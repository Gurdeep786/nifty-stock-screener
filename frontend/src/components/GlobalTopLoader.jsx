import React, { useEffect, useState } from 'react';
import { Box, LinearProgress } from '@mui/material';
import { subscribeApiLoading } from '../utils/apiLoader';

/**
 * Sleek top viewport progress bar positioned above the sticky Navbar
 * whenever any Axios API request is in flight across the entire app.
 */
export function GlobalTopLoader() {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return subscribeApiLoading((isLoading) => {
      setLoading(isLoading);
    });
  }, []);

  if (!loading) return null;

  return (
    <Box
      sx={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 2000,
        pointerEvents: 'none',
      }}
    >
      <LinearProgress
        sx={{
          height: 3,
          backgroundColor: 'rgba(6, 9, 19, 0.75)',
          boxShadow: '0 0 12px rgba(0, 229, 163, 0.65)',
          '& .MuiLinearProgress-bar': {
            background: 'linear-gradient(90deg, #00E5A3 0%, #00C2FF 50%, #00E5A3 100%)',
          },
        }}
      />
    </Box>
  );
}

