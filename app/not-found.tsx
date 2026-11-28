import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="card card-pad mx-auto mt-10 max-w-xl text-center">
      <div className="text-lg font-semibold text-primary-800">ไม่พบหน้าที่ต้องการ</div>
      <Link href="/" className="btn-primary mt-4">กลับหน้าแดชบอร์ด</Link>
    </div>
  );
}
