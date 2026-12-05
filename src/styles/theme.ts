import { createTheme } from '@mui/material/styles'

// Mirrors styles/tokens.css so MUI components stay visually consistent with
// the rest of the app's enterprise light theme (navy/royal/white).
export const theme = createTheme({
  palette: {
    primary: { main: '#2f6fb3' }, // royal
    secondary: { main: '#17385b' }, // navy
  },
  typography: {
    fontFamily: ['Roboto', 'Helvetica', 'Arial', 'sans-serif'].join(','),
  },
  shape: {
    borderRadius: 6,
  },
  components: {
    // Defer to our own CSS variables (incl. dark mode via data-theme) rather
    // than MUI's static light-palette defaults.
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: 'var(--bg)',
          color: 'var(--ink)',
        },
      },
    },
  },
})
