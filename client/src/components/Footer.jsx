export default function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-center sm:px-6 sm:text-left">
        <p className="font-bold text-slate-900">MeetConnect</p>
        <p className="text-sm leading-6 text-slate-600">
          Connecting candidates with experienced interviewers for focused practice.
        </p>
        <p className="text-xs text-slate-500">
          © {currentYear} MeetConnect. All rights reserved.
        </p>
      </div>
    </footer>
  )
}
