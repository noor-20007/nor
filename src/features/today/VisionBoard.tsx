import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useImageUrl } from '../../data/hooks.ts'
import { t } from '../../i18n/ar.ts'

export function VisionBoard({ path }: { path: string | null }) {
  const { data: url } = useImageUrl(path)
  const dialog = useRef<HTMLDialogElement>(null)
  const [zoomed, setZoomed] = useState(false)

  if (!path) {
    return (
      <Link to="/settings" className="block rounded-2xl border-2 border-dashed border-accent p-8 text-center">
        {t.board.empty}
      </Link>
    )
  }
  if (!url) return <div className="aspect-video rounded-2xl bg-surface" />
  return (
    <>
      <button type="button" className="block w-full" title={t.board.zoom} onClick={() => dialog.current?.showModal()}>
        <img src={url} alt={t.board.alt} className="h-auto w-full rounded-2xl" />
      </button>
      <dialog ref={dialog} onClose={() => setZoomed(false)} className="m-0 h-dvh max-h-none w-screen max-w-none bg-black">
        <div dir="ltr" className="h-full w-full overflow-auto">
          <div className={zoomed ? 'w-[250%]' : 'flex h-full items-center'}>
            <img src={url} alt={t.board.alt} className="w-full" onClick={() => setZoomed((z) => !z)} />
          </div>
        </div>
        <button type="button" className="fixed top-3 left-3 rounded-full bg-white px-4 py-2 text-black"
          onClick={() => dialog.current?.close()}>
          {t.board.close}
        </button>
      </dialog>
    </>
  )
}
