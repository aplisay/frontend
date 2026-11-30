import Box from '@mui/joy/Box';


// A form on the left and a plain panel in the theme colours on the right.
// The panel folds away on a narrow screen.
export default function SidePanelPage({ children, ...rest }) {

  return (<>
    <Box
      sx={(theme) => ({
        width:
          'clamp(100vw - var(--Cover-width), (var(--Collapsed-breakpoint) - 100vw) * 999, 100vw)',
        transition: 'width var(--Transition-duration)',
        transitionDelay: 'calc(var(--Transition-duration) + 0.1s)',
        position: 'relative',
        top: 'var(--Header-height)',
        zIndex: 1,
        display: 'flex',
        justifyContent: 'flex-end',
        backdropFilter: 'blur(4px)',
        backgroundColor: 'rgba(255 255 255 / 0.6)',
        [theme.getColorSchemeSelector('dark')]: {
          backgroundColor: 'rgba(19 19 24 / 0.4)',
        },
      })}
    >
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          minHeight: '100dvh',
          width:
            'clamp(var(--Form-maxWidth), (var(--Collapsed-breakpoint) - 100vw) * 999, 100%)',
          maxWidth: '100%',
          px: 2,
        }}
      >
        <Box {...rest}>
          {children}
        </Box>

      </Box>
    </Box>
    <Box
      sx={(theme) => ({
        height: '100%',
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        left: 'clamp(0px, (100vw - var(--Collapsed-breakpoint)) * 999, 100vw - var(--Cover-width))',
        transition: 'left var(--Transition-duration) !important',
        transitionDelay: 'calc(var(--Transition-duration) + 0.1s)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'background.level1',
        backgroundImage: `linear-gradient(160deg, ${theme.vars.palette.primary[100]}, ${theme.vars.palette.background.level2})`,
        [theme.getColorSchemeSelector('dark')]: {
          backgroundImage: `linear-gradient(160deg, ${theme.vars.palette.primary[900]}, ${theme.vars.palette.background.level1})`,
        }
      })}
    >
      {/* Hidden on a narrow screen, where the panel sits behind the form. */}
      <Box component="img" src="/logo.png" alt="" sx={{ width: 'min(40%, 260px)', opacity: 0.9, display: { xs: 'none', md: 'block' } }} />
    </Box>
  </>
  );
}
