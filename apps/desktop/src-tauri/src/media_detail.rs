use crate::projects::Worker;
use std::{
    io::{self, Read},
    path::Path,
    process::{Command, Stdio},
};
use tauri::{State, ipc::Response};

// One peak per 20 ms at first. Merge adjacent bins on long sources,
// retaining the peak and bounding the result regardless of duration.
fn peaks(mut pcm: impl Read) -> io::Result<Vec<u8>> {
    let mut bins = Vec::new();
    let mut width = 160u32;
    let mut buffer = [0; 16384];
    let (mut max, mut used) = (0u8, 0u32);
    loop {
        let n = pcm.read(&mut buffer)?;
        if n == 0 {
            break;
        }
        for &sample in &buffer[..n] {
            max = max.max(sample.abs_diff(128));
            used += 1;
            if used == width {
                bins.push(max);
                used = 0;
                max = 0;
                if bins.len() == 65536 {
                    bins = bins
                        .as_chunks::<2>()
                        .0
                        .iter()
                        .map(|p| p[0].max(p[1]))
                        .collect();
                    width *= 2;
                }
            }
        }
    }
    if used > 0 {
        bins.push(max)
    }
    if bins.is_empty() {
        return Err(io::ErrorKind::UnexpectedEof.into());
    }
    let mut data = width.to_le_bytes().to_vec();
    data.extend(bins);
    Ok(data)
}

pub(crate) fn decode(path: &Path, at: Option<u64>) -> Result<Vec<u8>, String> {
    let mut cmd = Command::new("ffmpeg");
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x08000000);
    }
    cmd.stdin(Stdio::null()).stderr(Stdio::null()).stdout(Stdio::piped())
        .args(["-nostdin","-v","error","-threads","1","-filter_threads","1",
        "-protocol_whitelist","file","-format_whitelist","mov,matroska,webm,avi,wav,flac,mp3,aac,ogg,png_pipe,jpeg_pipe,webp_pipe,bmp_pipe,image2"]);
    if let Some(us) = at.filter(|&n| n > 0) {
        cmd.args(["-ss", &format!("{us}us")]);
    }
    cmd.arg("-i").arg(path);
    if at.is_some() {
        cmd.args([
            "-map",
            "0:v:0",
            "-frames:v",
            "1",
            "-vf",
            "scale=176:100:force_original_aspect_ratio=decrease,pad=176:100:(ow-iw)/2:(oh-ih)/2",
            "-threads",
            "1",
            "-c:v",
            "mjpeg",
            "-q:v",
            "5",
            "-f",
            "image2pipe",
            "pipe:1",
        ]);
    } else {
        cmd.args([
            "-map",
            "0:a:0",
            "-af",
            "aresample=8000:async=1:first_pts=0",
            "-ac",
            "1",
            "-f",
            "u8",
            "pipe:1",
        ]);
    }
    let mut child = cmd.spawn().map_err(|_| "FFmpegUnavailable")?;
    let stdout = child.stdout.take().ok_or("DecodeFailed")?;
    let result = if at.is_some() {
        let mut jpeg = Vec::new();
        stdout.take(256 * 1024).read_to_end(&mut jpeg).map(|_| jpeg)
    } else {
        peaks(stdout)
    };
    if result.is_err() {
        let _ = child.kill();
    }
    let status = child.wait().map_err(|_| "DecodeFailed")?;
    result
        .ok()
        .filter(|v| status.success() && !v.is_empty())
        .ok_or_else(|| "DecodeFailed".into())
}

#[tauri::command]
pub async fn media_detail(
    worker: State<'_, Worker>,
    session: String,
    version: String,
    at: Option<u64>,
) -> Result<Response, String> {
    let (file, path) = worker
        .run(move |s| s.media_source(&session, &version))
        .await?;
    tauri::async_runtime::spawn_blocking(move || {
        let _source = file;
        decode(&path, at).map(Response::new)
    })
    .await
    .map_err(|_| "DecodeFailed")?
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn peaks_preserve_silence_transients_and_tail() {
        let mut data = vec![128; 321];
        data[160] = 0;
        data[320] = 160;
        assert_eq!(peaks(&data[..]).unwrap(), [160, 0, 0, 0, 0, 128, 32]);
        assert!(peaks(&[][..]).is_err());
    }
    #[test]
    fn long_media_preserves_peak_location() {
        let mut data = vec![128; 65536 * 160 + 1];
        data[320] = 255;
        let p = peaks(&data[..]).unwrap();
        assert_eq!(p.len(), 32769 + 4);
        assert_eq!(&p[..6], &[64, 1, 0, 0, 0, 127]);
    }
}
