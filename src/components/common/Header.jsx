import * as React from 'react';
import { useLocation } from 'react-router-dom';
import Box from '@mui/joy/Box';
import GlobalStyles from '@mui/joy/GlobalStyles';
import Sheet from '@mui/joy/Sheet';
import Typography from '@mui/joy/Typography';
import ColourSchemeToggle from './ColourSchemeToggle';
import LogoutIcon from '@mui/icons-material/Logout';
import Tooltip from '@mui/joy/Tooltip';
import { useAuth } from '../../api/auth';
import { signOut } from '../../api/auth-actions';
import { Link } from '@mui/joy';
import { useAgentFileActions } from '../../context/AgentFileActionsContext.jsx';
import { getAgent } from '../../api/agent';

const solidPages = {
  '/': true,
  '/api': true
}

function LogoutControl({ ...props }) {
  return <Tooltip title="Logout" {...props}>
    <LogoutIcon {...props} />
  </Tooltip>;
}

export default function Header(props) {
  const email = useAuth().user?.email;
  let path = useLocation();
  const { fileSession } = useAgentFileActions();
  const [agentLabel, setAgentLabel] = React.useState('');
  const selectedAgentId = fileSession?.selectedAgentId || null;

  React.useEffect(() => {
    if (!selectedAgentId) {
      setAgentLabel('');
      return;
    }
    let cancelled = false;
    getAgent(selectedAgentId)
      .then((a) => {
        if (cancelled) return;
        const name = (a?.name || '').trim();
        setAgentLabel(name || selectedAgentId);
      })
      .catch(() => {
        if (!cancelled) setAgentLabel(selectedAgentId);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedAgentId]);

  return (
    <Sheet
      sx={{
        display: { xs: 'none', sm: 'flex' },
        alignItems: 'center',
        position: 'fixed',
        top: 0,
        width: '100vw',
        height: 'var(--Header-height)',
        zIndex: 9995,
        py: 1,
        px: 2,
        gap: 1,
        backgroundColor: !solidPages[path.pathname] && 'transparent',
        boxShadow: !!solidPages[path.pathname] === '/' && 'sm',
      }}
    >
      <GlobalStyles
        styles={(theme) => ({
          ':root': {
            '--Header-height': '52px',
            '--Logo-height': '35px',
          },
        })}
      />
      <Box sx={{ mt: 1, mr: 5 }}>
        <Link href={path?.pathname === '/' ? '/api' : '/'}>
          <img src="/logo.png" height={35} alt="Aplisay logo" />
        </Link>
      </Box>
      {path?.pathname === '/' && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            minWidth: 0,
          }}
        >
          <Typography
            level="body-sm"
            fontWeight="md"
            noWrap
            sx={{ maxWidth: { xs: 120, md: 360 } }}
            title={agentLabel || undefined}
          >
            {agentLabel?.trim() ? agentLabel : '—'}
          </Typography>
        </Box>
      )}
      {path?.pathname === '/api' && (
        <Typography fontWeight="lg">LLM Voice API</Typography>
      )}
      <Box sx={{ flex: 1, minWidth: 0 }} />
      {email && <Typography
        sx={{ mr: 5, alignItems: 'flex-start' }}
        startDecorator={<LogoutControl onClick={signOut}/>} 
        fontWeight="sm"
      >
        {email}
      </Typography>}
      <ColourSchemeToggle />
    </Sheet>
  );
}
