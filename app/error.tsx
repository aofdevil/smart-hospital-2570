'use client';
export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card card-pad mx-auto mt-10 max-w-xl text-center">
      <div className="text-lg font-semibold text-red-600">เกิดข้อผิดพลาดในการโหลดข้อมูล</div>
      <p className="mt-2 text-sm text-slate-600">{error.message}</p>
      <button className="btn-primary mt-4" onClick={reset}>ลองใหม่</button>
    </div>
  );
}
