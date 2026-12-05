import MuiButton from '@mui/material/Button'
import { STAGE_LABELS } from '../../utils/stages'
import { useStore } from '../../store'
import styles from './BulkProgressPanel.module.css'

// Data in:   none (reads dealsSlice.bulkProgress directly)
// Events out: none — writes via dealsSlice.retryBulkFailures/dismissBulkProgress
// Live chunk progress for a bulk move; partial-failure retry lives HERE, not
// in the bell (SPEC §10/§11) — the bell only gets the tidy end summary.
function BulkProgressPanel() {
  const progress = useStore((s) => s.bulkProgress)
  const retryBulkFailures = useStore((s) => s.retryBulkFailures)
  const dismissBulkProgress = useStore((s) => s.dismissBulkProgress)

  if (!progress) return null

  const { toStage, totalChunks, completedChunks, okCount, failedIds, isRunning, isRetry } = progress

  const renderStatus = () => {
    if (isRunning) {
      return `chunk ${completedChunks}/${totalChunks} · ${okCount.toLocaleString()} ok · ${failedIds.length.toLocaleString()} failed`
    }
    return `Done · ${okCount.toLocaleString()} ok · ${failedIds.length.toLocaleString()} failed`
  }

  return (
    <div className={styles.panel} role="status" aria-live="polite">
      <span className={styles.header}>
        {isRetry ? 'Retrying' : 'Moving'} to {STAGE_LABELS[toStage]}
      </span>
      <p className={styles.status}>{renderStatus()}</p>
      {!isRunning && failedIds.length > 0 && (
        <MuiButton
          variant="outlined"
          size="small"
          sx={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
          onClick={retryBulkFailures}
        >
          Retry {failedIds.length.toLocaleString()} failed
        </MuiButton>
      )}
      {!isRunning && (
        <MuiButton variant="text" size="small" onClick={dismissBulkProgress} aria-label="Dismiss bulk progress">
          Dismiss
        </MuiButton>
      )}
    </div>
  )
}

export default BulkProgressPanel
