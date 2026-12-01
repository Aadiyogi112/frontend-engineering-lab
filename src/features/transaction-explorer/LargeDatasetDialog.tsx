import { useEffect, useRef } from 'react'

interface Props { size: number; onContinue: () => void; onCancel: () => void }

export default function LargeDatasetDialog({ size, onContinue, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const trigger = document.activeElement
    const element = dialog.current!
    element.showModal()
    return () => {
      element.close()
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])
  return (
    <dialog ref={dialog} aria-labelledby="large-title" aria-describedby="large-description"
      onCancel={event => { event.preventDefault(); onCancel() }} className="workload-dialog">
      <h2 id="large-title" className="text-xl font-semibold">Render {size.toLocaleString('en-IN')} transactions in Normal mode?</h2>
      <p id="large-description" className="my-4">Normal renders every matching row. This dataset may make the browser unresponsive. Continue activates Normal mode for this dataset with your current search and filters.</p>
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" autoFocus onClick={onCancel} className="explorer-button">Cancel</button>
        <button type="button" onClick={onContinue} className="explorer-button">Continue</button>
      </div>
    </dialog>
  )
}
