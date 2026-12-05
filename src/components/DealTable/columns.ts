// Shared between the header row and each data row so columns stay aligned.
// `align` drives text-align on the cell (see DealTable.module.css's
// .alignCenter/.alignRight) — chips/avatars/icon-buttons are all inline-flex
// by default so they respond to text-align the same as plain text.
// The leading 48px select column is rendered separately (it holds a
// checkbox, not a text label), so it's not part of the COLUMNS list below.
// Only Company is flexible (minmax(0, 1fr)) — it absorbs whatever width the
// fixed-width columns don't use, the CSS-grid equivalent of a <colgroup>
// with one `width: auto` column and table-layout: fixed everywhere else.
export const COLUMN_TEMPLATE = '48px minmax(0, 1fr) 160px 90px 130px 110px 90px 140px 56px'

export const COLUMNS = [
  { key: 'company', label: 'Company', align: 'left', sortable: true },
  { key: 'stage', label: 'Stage', align: 'left', sortable: false },
  { key: 'priority', label: 'Priority', align: 'center', sortable: true },
  { key: 'amount', label: 'Amount', align: 'right', sortable: true },
  { key: 'licenses', label: 'Licenses', align: 'right', sortable: true },
  { key: 'owner', label: 'Owner', align: 'center', sortable: false },
  { key: 'lastActivity', label: 'Last activity', align: 'left', sortable: true },
  { key: 'actions', label: '', align: 'center', sortable: false },
] as const
