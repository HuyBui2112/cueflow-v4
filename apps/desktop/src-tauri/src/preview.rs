use crate::projects::Worker;
use std::{
    fs::File,
    io::{Read, Seek, SeekFrom},
};
use tauri::{
    Manager, UriSchemeContext, UriSchemeResponder,
    http::{Method, Request, Response},
};

const BLOCK: u64 = 2 * 1024 * 1024;
const MAX_IMAGE: u64 = 32 * 1024 * 1024;

fn mime(ext: &str) -> Option<&'static str> {
    Some(match ext {
        "mp4" | "m4v" => "video/mp4",
        "mov" => "video/quicktime",
        "mkv" => "video/x-matroska",
        "avi" => "video/x-msvideo",
        "webm" => "video/webm",
        "mp3" => "audio/mpeg",
        "aac" => "audio/aac",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "flac" => "audio/flac",
        "ogg" | "opus" => "audio/ogg",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "bmp" => "image/bmp",
        _ => return None,
    })
}

// Single inclusive HTTP byte range. WebView2 requests more blocks as it decodes.
fn bytes(header: &str, len: u64) -> Option<(u64, u64)> {
    let last = len.checked_sub(1)?;
    let (from, to) = header.strip_prefix("bytes=")?.split_once('-')?;
    let (start, end) = if from.is_empty() {
        let suffix = to.parse::<u64>().ok()?;
        (len.saturating_sub(suffix), last)
    } else {
        (
            from.parse::<u64>().ok()?,
            if to.is_empty() {
                last
            } else {
                to.parse::<u64>().ok()?.min(last)
            },
        )
    };
    (start <= end).then(|| (start, end.min(start.saturating_add(BLOCK - 1))))
}
fn failure(status: u16) -> Response<Vec<u8>> {
    Response::builder().status(status).body(vec![]).unwrap()
}
fn read(
    request: Request<Vec<u8>>,
    mut file: File,
    ext: String,
) -> std::io::Result<Response<Vec<u8>>> {
    let Some(mime) = mime(&ext) else {
        return Ok(failure(415));
    };
    let len = file.metadata()?.len();
    let mut builder = Response::builder()
        .header("Content-Type", mime)
        .header("Cache-Control", "no-store")
        .header("X-Content-Type-Options", "nosniff")
        .header("Accept-Ranges", "bytes");
    let head = request.method() == Method::HEAD;
    let range = request.headers().get("range");
    let limit = if mime.starts_with("image/") {
        MAX_IMAGE
    } else {
        BLOCK
    };
    let (start, count) = if !head && (range.is_some() || len > limit) {
        if range.is_none() && mime.starts_with("image/") {
            return Ok(failure(413));
        }
        let header = range.map_or("bytes=0-", |v| v.to_str().unwrap_or(""));
        let Some((start, end)) = bytes(header, len) else {
            return Ok(builder
                .status(416)
                .header("Content-Range", format!("bytes */{len}"))
                .body(vec![])
                .unwrap());
        };
        builder = builder
            .status(206)
            .header("Content-Range", format!("bytes {start}-{end}/{len}"));
        (start, end - start + 1)
    } else {
        (0, len)
    };
    let mut data = vec![];
    if !head {
        file.seek(SeekFrom::Start(start))?;
        data.resize(count as usize, 0);
        file.read_exact(&mut data)?;
    }
    Ok(builder.header("Content-Length", count).body(data).unwrap())
}

pub fn serve(
    ctx: UriSchemeContext<'_, tauri::Wry>,
    request: Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    if ctx.webview_label() != "main" || !matches!(*request.method(), Method::GET | Method::HEAD) {
        responder.respond(failure(403));
        return;
    }
    let Some((session, version)) = request
        .uri()
        .path()
        .strip_prefix('/')
        .and_then(|p| p.split_once('_'))
    else {
        responder.respond(failure(400));
        return;
    };
    let (session, version) = (session.to_owned(), version.to_owned());
    let app = ctx.app_handle().clone();
    tauri::async_runtime::spawn(async move {
        let source = app
            .state::<Worker>()
            .run(move |store| store.preview_file(&session, &version))
            .await;
        let response = match source {
            Ok((file, ext)) => {
                tauri::async_runtime::spawn_blocking(move || read(request, file, ext))
                    .await
                    .ok()
                    .and_then(Result::ok)
                    .unwrap_or_else(|| failure(500))
            }
            Err(_) => failure(404),
        };
        responder.respond(response);
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn partial_response_matches_requested_bytes() {
        let fixture = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("Cargo.toml");
        let expected = std::fs::read(&fixture).unwrap();
        let fetch = |range: &str| {
            let req = Request::builder()
                .header("Range", range)
                .body(vec![])
                .unwrap();
            read(req, File::open(&fixture).unwrap(), "mp4".into()).unwrap()
        };
        let part = fetch("bytes=4-17");
        assert_eq!(part.status(), 206);
        assert_eq!(
            part.headers()["Content-Range"],
            format!("bytes 4-17/{}", expected.len())
        );
        assert_eq!(part.body(), &expected[4..18]);
        assert_eq!(fetch("bytes=999999-").status(), 416);
    }
    #[test]
    fn bounds_and_invalid_ranges() {
        assert_eq!(bytes("bytes=0-", BLOCK * 5), Some((0, BLOCK - 1)));
        assert_eq!(bytes("bytes=20-200", 100), Some((20, 99)));
        assert_eq!(bytes("bytes=-3", 100), Some((97, 99)));
        for s in [
            "bytes=100-",
            "bytes=-0",
            "bytes=10-8",
            "bytes=0-1,2-3",
            "bytes=-",
        ] {
            assert_eq!(bytes(s, 100), None);
        }
        assert_eq!(bytes("bytes=0-", 0), None);
    }
}
