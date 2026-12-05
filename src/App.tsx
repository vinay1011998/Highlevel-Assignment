import BulkProgressPanel from './components/BulkProgressPanel/BulkProgressPanel'
import DealDetail from './components/DealDetail/DealDetail'
import DealTable from './components/DealTable/DealTable'
import HelpOverlay from './components/HelpOverlay/HelpOverlay'
import TopBar from './components/TopBar/TopBar'
import { useDealEvents } from './hooks/useDealEvents'
import { useLoadDeals } from './hooks/useLoadDeals'

// Data in:   none (root shell)
// Events out: none
// Keeps dealsSlice in sync with filters/sort/scope, starts the teammate
// simulator + event stream, then renders the workspace.

function App() {
  useLoadDeals()
  useDealEvents()

  return (
    <div className="app-shell">
      <TopBar />
      <BulkProgressPanel />
      <DealTable />
      <DealDetail />
      <HelpOverlay />
    </div>
  )
}

export default App
