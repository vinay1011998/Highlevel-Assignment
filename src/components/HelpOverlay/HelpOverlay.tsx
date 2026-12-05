import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { useStore } from '../../store'
import styles from './HelpOverlay.module.css'

// Full keymap, SPEC §12.
const SHORTCUTS: ReadonlyArray<readonly [string, string]> = [
  ['↑ / ↓', 'Move row focus'],
  ['Space', 'Toggle-select focused row'],
  ['Shift+↑/↓', 'Extend selection'],
  ['Cmd/Ctrl+A', 'Select all matching the current filter'],
  ['m', 'Open stage-move menu for focused/selected'],
  ['Enter', 'Open deal detail'],
  ['/', 'Focus search'],
  ['f', 'Focus filters'],
  ['r', 'Retry focused failed save'],
  ['Esc', 'Clear selection / close menu'],
  ['?', 'Toggle this overlay'],
]

// Data in:   none (reads uiSlice.isHelpOpen directly)
// Events out: none (closes via uiSlice.setHelpOpen)
function HelpOverlay() {
  //global state
  const isHelpOpen = useStore((s) => s.isHelpOpen)
  const setHelpOpen = useStore((s) => s.setHelpOpen)

  return (
    <Dialog open={isHelpOpen} onClose={() => setHelpOpen(false)}>
      <DialogTitle>Keyboard shortcuts</DialogTitle>
      <DialogContent>
        <ul className={styles.list}>
          {SHORTCUTS.map(([key, action]) => (
            <li key={key}>
              <span className={styles.key}>{key}</span>
              <span className={styles.action}>{action}</span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}

export default HelpOverlay
