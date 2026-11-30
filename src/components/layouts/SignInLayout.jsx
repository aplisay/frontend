import Typography from '@mui/joy/Typography';
import { formLabelClasses } from '@mui/joy/FormLabel';
import SidePanelPage from './SidePanelPage';

// The frame of each sign-in page: a heading, a line under it, then the forms.
export default function SignInLayout({ title, subtitle, children }) {
  return (
    <SidePanelPage component="main"
      sx={{
        my: 'auto',
        py: 2,
        pb: 5,
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        width: 400,
        maxWidth: '100%',
        mx: 'auto',
        borderRadius: 'sm',
        '& form': {
          display: 'flex',
          flexDirection: 'column',
          gap: 2,
        },
        [`& .${formLabelClasses.asterisk}`]: {
          visibility: 'hidden',
        },
      }}>
      <div>
        <Typography component="h1" fontSize="xl2" fontWeight="lg">{title}</Typography>
        {subtitle && <Typography level="body2" sx={{ my: 1, mb: 3 }}>{subtitle}</Typography>}
      </div>
      {children}
    </SidePanelPage>
  );
}
