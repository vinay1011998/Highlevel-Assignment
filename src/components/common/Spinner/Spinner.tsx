import styles from './Spinner.module.css'

// Data in:   size + accessible label
// Events out: none
interface SpinnerProps {
  size?: number
  label?: string
}

function Spinner({ size = 14, label = 'Loading' }: SpinnerProps) {
  return <span className={styles.spinner} style={{ width: size, height: size }} role="status" aria-label={label} />
}

export default Spinner
