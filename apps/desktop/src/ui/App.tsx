import { useEffect, useState } from "react";

export function App({ loadLabel }: { loadLabel: () => Promise<string> }) {
  const [label, setLabel] = useState("CueFlow");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    loadLabel()
      .then(setLabel)
      .catch((error: unknown) => {
        console.error("CueFlow IPC", error);
        setFailed(true);
      });
  }, [loadLabel]);

  return (
    <main className="grid min-h-screen place-content-center justify-items-center gap-5 bg-[#101216] text-white">
      <div
        aria-hidden="true"
        className="size-14 rounded-full border-8 border-teal-300 border-r-transparent"
      />
      <h1 className="text-3xl font-semibold tracking-tight">{label}</h1>
      {failed && (
        <p role="alert" className="text-rose-300">
          Không thể lấy phiên bản từ ứng dụng. Hãy khởi động lại CueFlow.
        </p>
      )}
    </main>
  );
}
