import './EditButton.css'

type EditButtonProps = {
  editing: boolean
  onToggle: () => void
}

/**
 * Button in the topbar of the shift summary page that switches the page in
 * and out of edit mode.
 *
 * It holds no state itself: the summary page owns `editing` and passes it in,
 * so the rest of the page can react to the same value. While editing, the
 * label changes to "Færdig" and `aria-pressed` is true.
 */
export default function EditButton({ editing, onToggle }: EditButtonProps) {
  return (
    <button
      type="button"
      className="summary-edit-button"
      aria-pressed={editing}
      onClick={onToggle}>
      {editing ? 'Færdig' : 'Rediger'}
    </button>
  )
}
