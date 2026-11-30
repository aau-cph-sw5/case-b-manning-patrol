import './Summary.css'
import ButtonToDashboard from './ButtonToDashboard.tsx'
import { getShiftSummary, type ShiftSummary as ShiftSummaryData } from '@/api/shiftSummaryApi'

export default function Summary() {
  return (
    <div className="summary-page">
      <header className="topbar">
        <div className="brand">
          <span className="logo">METRO</span>
        </div>
        <ButtonToDashboard />
      </header>
    </div>
  )
}