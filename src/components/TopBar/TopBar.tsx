import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded'
import MuiAvatar from '@mui/material/Avatar'
import AvatarGroup from '@mui/material/AvatarGroup'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import { alpha } from '@mui/material/styles'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import { useCallback, useState } from 'react'
import logoUrl from '../../assets/highlevel-logo.svg'
import { toneFor } from '../../utils/avatarColor'
import type { Scope } from '../../store/identitySlice'
import { useStore } from '../../store'
import ActivityCenter from '../ActivityCenter/ActivityCenter'
import IdentityOverflowMenu from './IdentityOverflowMenu'
import styles from './TopBar.module.css'

const H = 34 // one height for every control in the row
const AVATAR_SX = { width: 30, height: 30, fontSize: 12, fontWeight: 600, cursor: 'pointer' }
const MAX_VISIBLE_REPS = 5
// AvatarGroup's `max` counts the "+N" surplus slot itself, so only the first
// max-1 children ever render as real avatars — the rest sit behind "+N".
const VISIBLE_COUNT = MAX_VISIBLE_REPS - 1
// Matches AvatarGroup's default spacing="medium" (-8px overlap). Two equal
// circles offset by this amount actually cross at the midpoint between their
// centers — HALF the overlap — not at the full overlap. Clipping the full
// amount cuts past where the neighbor's circle really reaches near the top/
// bottom, leaving a gap; clipping half lines up exactly with it.
const OVERLAP_PX = 8
// +1px beyond the exact math: the clip line only touches the neighbor's
// circle at a single point (the lens tip) and sits a hair inside it everywhere
// else, so anti-aliasing on the clip and on the neighbor's own edge can still
// leave a 1px sliver of ring showing. Nudging past the exact midpoint absorbs
// that without reopening a visible gap.
const HALF_OVERLAP_PX = OVERLAP_PX / 2 + 2

// Same size/style as ActivityCenter's bell, so both action icons match.
const ICON_BUTTON_SX = {
  width: H,
  height: H,
  borderRadius: 2,
  color: 'text.secondary',
  '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
}

// Data in:   none (reads identitySlice directly)
// Events out: none (writes identity/scope via store actions)

// Identity avatar switcher: click a visible avatar to switch directly; click
// "+N" to pick from the reps it's hiding. Mine/All scope toggle. Notification
// bell + Help — three groups separated by dividers, all the same height.

function TopBar() {
  //Sales Team Data
  const reps = useStore((s) => s.reps)
  //Current employee selected
  const currentUserId = useStore((s) => s.currentUserId)
  //Scope suggest what is clicked ie Mine or All
  const scope = useStore((s) => s.scope)
  
  //Gets Data from store
  const setCurrentUserId = useStore((s) => s.setCurrentUserId)
  const setScope = useStore((s) => s.setScope)

  const setHelpOpen = useStore((s) => s.setHelpOpen)

  const [identityMenuAnchor, setIdentityMenuAnchor] = useState<HTMLElement | null>(null)

  const hiddenReps = reps.slice(VISIBLE_COUNT)
  const isCurrentHidden = hiddenReps.some((rep) => rep.id === currentUserId)

  const handleOpenIdentityMenu = useCallback(
    (event: React.MouseEvent<HTMLElement>) => setIdentityMenuAnchor(event.currentTarget),
    [],
  )

  const handleCloseIdentityMenu = useCallback(() => setIdentityMenuAnchor(null), [])

  const handlePickIdentity = useCallback(
    (id: string) => {
      setCurrentUserId(id)
      setIdentityMenuAnchor(null)
    },
    [setCurrentUserId],
  )

  const handleScopeChange = useCallback(
    (_event: React.MouseEvent<HTMLElement>, newScope: Scope | null) => {
      // Guard against null so one option always stays selected.
      if (newScope !== null) setScope(newScope)
    },
    [setScope],
  )

  const renderIdentity = () => (
    <>
      <AvatarGroup
        max={MAX_VISIBLE_REPS}
        aria-label="Switch identity"
        slotProps={{
          surplus: {
            onClick: handleOpenIdentityMenu,
            sx: (t) => ({
              ...AVATAR_SX,
              bgcolor: t.palette.action.selected,
              color: t.palette.text.primary,
              position: 'relative',
              // Bold ring drawn INSIDE the circle — never extends past its own
              // edge, so it can't bleed outward on its own.
              boxShadow: isCurrentHidden ? `inset 0 0 0 3px ${t.palette.primary.main}` : undefined,
              // This avatar naturally paints on top of its left neighbor, so
              // without this it (and its ring) show fully over that neighbor.
              clipPath: isCurrentHidden ? `inset(0 0 0 ${HALF_OVERLAP_PX}px)` : undefined,
            }),
          },
        }}
      >
        {reps.map((rep, index) => {
          const tone = toneFor(rep.id)
          // reps[0] has no left neighbor, so there's nothing to clip for it.
          const hasLeftNeighbor = index > 0
          return (
            <Tooltip key={rep.id} title={rep.name} arrow>
              <MuiAvatar
                onClick={() => handlePickIdentity(rep.id)}
                sx={(t) => {
                  const isSelected = rep.id === currentUserId
                  return {
                    ...AVATAR_SX,
                    bgcolor: alpha(t.palette[tone].main, 0.15),
                    color: t.palette[tone].dark,
                    position: 'relative',
                    // Bold ring drawn INSIDE the circle — never extends past
                    // its own edge, so it can't bleed outward on its own.
                    boxShadow: isSelected ? `inset 0 0 0 3px ${t.palette.primary.main}` : undefined,
                    // This avatar naturally paints on top of its left neighbor,
                    // so without this it (and its ring) show fully over that
                    // neighbor.
                    clipPath: isSelected && hasLeftNeighbor ? `inset(0 0 0 ${HALF_OVERLAP_PX}px)` : undefined,
                  }
                }}
              >
                {rep.avatar}
              </MuiAvatar>
            </Tooltip>
          )
        })}
      </AvatarGroup>
      <IdentityOverflowMenu
        anchorEl={identityMenuAnchor}
        reps={hiddenReps}
        currentUserId={currentUserId}
        onPick={handlePickIdentity}
        onClose={handleCloseIdentityMenu}
      />
    </>
  )

  return (
    <header className={styles.topBar}>
      <Stack
        direction="row"
        spacing={1.5}
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}
      >
        {/* Image */}
        <img src={logoUrl} alt="HighLevel" className={styles.logo} />

        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          {renderIdentity()}
          <Divider orientation="vertical" flexItem sx={{ my: 1 }} />

          <ToggleButtonGroup
            value={scope}
            exclusive
            onChange={handleScopeChange}
            size="small"
            aria-label="Scope"
            sx={{
              height: H,
              p: '3px',
              gap: '3px',
              bgcolor: 'action.hover',
              borderRadius: 999,
              '& .MuiToggleButton-root': {
                border: 0,
                borderRadius: '999px !important',
                px: 1.75,
                textTransform: 'none',
                fontWeight: 500,
                fontSize: 13,
                color: 'text.secondary',
                '&.Mui-selected': {
                  bgcolor: 'background.paper',
                  color: 'text.primary',
                  boxShadow: '0 1px 2px rgba(0,0,0,.08), 0 1px 3px rgba(0,0,0,.06)',
                  '&:hover': { bgcolor: 'background.paper' },
                },
              },
            }}
          >
            <ToggleButton value="mine">Mine</ToggleButton>
            <ToggleButton value="all">All</ToggleButton>
          </ToggleButtonGroup>
          <Divider orientation="vertical" flexItem sx={{ my: 1 }} />

          <Stack direction="row" spacing={0.5}>
            <ActivityCenter />
            <Tooltip title="Help">
              <IconButton aria-label="Keyboard shortcuts" onClick={() => setHelpOpen(true)} sx={ICON_BUTTON_SX}>
                 {/* Help Component */}
                <HelpOutlineRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
      </Stack>
    </header>
  )
}

export default TopBar
