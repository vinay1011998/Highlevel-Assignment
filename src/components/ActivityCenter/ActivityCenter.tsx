import ArrowRightAltRounded from '@mui/icons-material/ArrowRightAltRounded'
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded'
import ReplayRounded from '@mui/icons-material/ReplayRounded'
import MuiAvatar from '@mui/material/Avatar'
import Badge from '@mui/material/Badge'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import Link from '@mui/material/Link'
import List from '@mui/material/List'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemText from '@mui/material/ListItemText'
import Popover from '@mui/material/Popover'
import { alpha } from '@mui/material/styles'
import Stack from '@mui/material/Stack'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useCallback, useMemo, useState } from 'react'
import { toneFor } from '../../utils/avatarColor'
import { STAGE_LABELS } from '../../utils/stages'
import { dayLabel, relativeTime } from '../../utils/time'
import type { Stage } from '../../utils/types'
import { useStore } from '../../store'
import type { TeamUpdate } from '../../store/activitySlice'

type TabKey = 'team' | 'mine'

// Same size/style as TopBar's Help icon button, so the action icons match.
const ICON_BUTTON_SX = {
  width: 34,
  height: 34,
  borderRadius: 2,
  color: 'text.secondary',
  '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
}

const PAPER_SX = {
  mt: 1,
  width: 380,
  borderRadius: 3,
  overflow: 'hidden',
  border: (t: { palette: { divider: string } }) => `1px solid ${t.palette.divider}`,
  boxShadow: '0 12px 32px rgba(16,24,40,.12), 0 2px 6px rgba(16,24,40,.06)',
}

const EMPTY_TEAM_MESSAGE = 'No team updates yet.'
const EMPTY_ACTIONS_MESSAGE = 'No actions yet.'

// Stage chip tone — reuses MUI's semantic palette, not arbitrary colors.
const STAGE_TONE: Record<Stage, 'success' | 'warning' | 'error' | 'info'> = {
  new_lead: 'info',
  contacted: 'info',
  demo_done: 'info',
  proposal_sent: 'info',
  negotiation: 'warning',
  won: 'success',
  lost: 'error',
}

// Data in:   none (reads activitySlice + identitySlice's reps directly)
// Events out: none (Retry writes via dealsSlice.retryMove)
// Bell button opening a two-tab panel: Team Updates + My Actions (SPEC §10).
function ActivityCenter() {

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [activeTab, setActiveTab] = useState<TabKey>('team')

  
  const reps = useStore((s) => s.reps)
  const teamUpdates = useStore((s) => s.teamUpdates)

  const myActions = useStore((s) => s.myActions)
  const bulkActions = useStore((s) => s.bulkActions)

  const retryMove = useStore((s) => s.retryMove)
  
  const markAllTeamUpdatesRead = useStore((s) => s.markAllTeamUpdatesRead)

  const unreadCount = useMemo(() => teamUpdates.filter((u) => !u.read).length, [teamUpdates])
  const myActionsCount = useMemo(() => Object.keys(myActions).length + bulkActions.length, [myActions, bulkActions])

  const handleToggle = useCallback(
    (event: React.MouseEvent<HTMLElement>) => setAnchorEl((current) => (current ? null : event.currentTarget)),
    [],
  )
  const handleClose = useCallback(() => setAnchorEl(null), [])

  const repFor = useCallback((actorId?: string) => reps.find((rep) => rep.id === actorId), [reps])

  const renderUpdateText = (update: TeamUpdate) => {
    const actor = repFor(update.actorId)
    if (!actor || (update.kind !== 'updated' && update.kind !== 'bulk')) {
      return <Typography sx={{ fontSize: 13 }}>{update.summary}</Typography>
    }
    if (update.kind === 'bulk') {
      if (!update.toStage) return <Typography sx={{ fontSize: 13 }}>{update.summary}</Typography>
      return (
        <Typography sx={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'wrap' }}>
          <Typography component="span" sx={{ fontSize: 13, fontWeight: 700 }}>
            {actor.name}
          </Typography>
          moved {update.dealCount.toLocaleString()} deals
          <ArrowRightAltRounded fontSize="small" sx={{ color: 'text.disabled' }} />
          <Chip
            label={STAGE_LABELS[update.toStage]}
            size="small"
            color={STAGE_TONE[update.toStage]}
            variant="outlined"
            sx={{ height: 20, fontSize: 11, fontWeight: 600, verticalAlign: 'middle' }}
          />
        </Typography>
      )
    }
    if (!update.company) return <Typography sx={{ fontSize: 13 }}>{update.summary}</Typography>
    return (
      <Typography sx={{ fontSize: 13 }}>
        <Typography component="span" sx={{ fontSize: 13, fontWeight: 700 }}>
          {actor.name}
        </Typography>{' '}
        {update.toStage ? 'moved' : 'updated'}{' '}
        <Typography component="span" sx={{ fontSize: 13, fontWeight: 700 }}>
          {update.company}
        </Typography>
        {update.toStage && (
          <>
            {' '}
            to{' '}
            <Chip
              label={STAGE_LABELS[update.toStage]}
              size="small"
              color={STAGE_TONE[update.toStage]}
              variant="outlined"
              sx={{ height: 20, fontSize: 11, fontWeight: 600, verticalAlign: 'middle' }}
            />
          </>
        )}
      </Typography>
    )
  }

  const renderTeamUpdates = () => {
    if (teamUpdates.length === 0) return <Typography sx={{ p: 3, textAlign: 'center' }}>{EMPTY_TEAM_MESSAGE}</Typography>

    let lastDay = ''
    return (
      <List dense disablePadding>
        {teamUpdates.map((update) => {
          const actor = repFor(update.actorId)
          const day = dayLabel(update.at)
          const showDayHeader = day !== lastDay
          lastDay = day
          return (
            <Box key={update.id}>
              {showDayHeader && (
                <Typography sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: 11, fontWeight: 600, color: 'text.disabled' }}>
                  {day}
                </Typography>
              )}
              <Stack
                direction="row"
                spacing={1.5}
                sx={{
                  alignItems: 'flex-start',
                  px: 2,
                  py: 1,
                  bgcolor: update.read ? 'transparent' : 'var(--selection)',
                }}
              >
                <ListItemAvatar sx={{ minWidth: 0 }}>
                  <MuiAvatar
                    sx={(t) => ({
                      width: 30,
                      height: 30,
                      fontSize: 12,
                      fontWeight: 600,
                      bgcolor: alpha(t.palette[toneFor(update.actorId ?? update.id)].main, 0.15),
                      color: t.palette[toneFor(update.actorId ?? update.id)].dark,
                    })}
                  >
                    {actor?.avatar ?? '?'}
                  </MuiAvatar>
                </ListItemAvatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {renderUpdateText(update)}
                  <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }}>
                    {relativeTime(update.at)}
                    {update.fieldChanged ? ` · ${update.fieldChanged}` : ''}
                  </Typography>
                </Box>
                {!update.read && (
                  <Box
                    sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'primary.main', mt: 0.75, flexShrink: 0 }}
                  />
                )}
              </Stack>
            </Box>
          )
        })}
      </List>
    )
  }

  const renderMyActions = () => {
    const actions = Object.values(myActions)
    if (actions.length === 0 && bulkActions.length === 0) {
      return <Typography sx={{ p: 3, textAlign: 'center' }}>{EMPTY_ACTIONS_MESSAGE}</Typography>
    }
    return (
      <List dense disablePadding>
        {bulkActions.map((bulk) => (
          <ListItemText
            key={bulk.id}
            sx={{ px: 2, py: 1, m: 0 }}
            primary={
              <Typography sx={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                Moved {bulk.totalOk.toLocaleString()}{' '}
                <ArrowRightAltRounded fontSize="small" sx={{ color: 'text.disabled' }} /> {STAGE_LABELS[bulk.toStage]}
                {bulk.totalFailed > 0 ? ` (${bulk.totalFailed.toLocaleString()} failed)` : ''}
              </Typography>
            }
            secondary={relativeTime(bulk.at)}
          />
        ))}
        {actions.map((action) => (
          <Stack
            key={action.dealId}
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1 }}
          >
            <Typography sx={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              {action.company} <ArrowRightAltRounded fontSize="small" sx={{ color: 'text.disabled' }} />{' '}
              {STAGE_LABELS[action.toStage]}
            </Typography>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
              {action.status === 'failed' && (
                <Tooltip title="Retry">
                  <IconButton
                    size="small"
                    onClick={() => retryMove(action.dealId)}
                    aria-label={`Retry move for ${action.company}`}
                    sx={{ width: 22, height: 22, color: 'var(--danger)' }}
                  >
                    <ReplayRounded sx={{ fontSize: 16 }} />
                  </IconButton>
                </Tooltip>
              )}
              <Chip
                label={action.status}
                size="small"
                color={action.status === 'done' ? 'success' : action.status === 'failed' ? 'error' : 'default'}
                sx={{ height: 20, fontSize: 10.5, textTransform: 'uppercase', fontWeight: 700 }}
              />
            </Stack>
          </Stack>
        ))}
      </List>
    )
  }

  return (
    <>
      <Tooltip title={`${unreadCount} notifications`}>
        <IconButton aria-label="Activity" aria-expanded={anchorEl !== null} onClick={handleToggle} sx={ICON_BUTTON_SX}>
          <Badge
            badgeContent={unreadCount}
            color="error"
            max={9}
            sx={{
              '& .MuiBadge-badge': {
                fontSize: 10,
                height: 16,
                minWidth: 16,
                px: 0.5,
                border: (t) => `2px solid ${t.palette.background.paper}`,
              },
            }}
          >
            <NotificationsNoneRoundedIcon fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={anchorEl !== null}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{ paper: { sx: PAPER_SX } }}
      >
        <Box role="dialog" aria-label="Activity">
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', px: 2, pt: 1.75, pb: 1 }}
          >
            <Typography sx={{ fontSize: 16, fontWeight: 700 }}>Notifications</Typography>
            {unreadCount > 0 && (
              <Link component="button" variant="caption" underline="hover" onClick={markAllTeamUpdatesRead}>
                Mark all read
              </Link>
            )}
          </Stack>

          <Tabs
            value={activeTab}
            onChange={(_event, value: TabKey) => setActiveTab(value)}
            sx={{ px: 1, minHeight: 36, '& .MuiTab-root': { minHeight: 36, textTransform: 'none', fontSize: 13 } }}
          >
            <Tab
              value="team"
              label={
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <span>Team Updates</span>
                  <Chip label={unreadCount} size="small" sx={{ height: 18, fontSize: 10.5 }} />
                </Stack>
              }
            />
            <Tab
              value="mine"
              label={
                <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                  <span>My Actions</span>
                  <Chip label={myActionsCount} size="small" sx={{ height: 18, fontSize: 10.5 }} />
                </Stack>
              }
            />
          </Tabs>

          <Box sx={{ maxHeight: 360, overflowY: 'auto', borderTop: (t) => `1px solid ${t.palette.divider}` }}>
            {activeTab === 'team' ? renderTeamUpdates() : renderMyActions()}
          </Box>
        </Box>
      </Popover>
    </>
  )
}

export default ActivityCenter
