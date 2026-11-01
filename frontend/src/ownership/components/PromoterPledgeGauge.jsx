import React from 'react';
import { Box, Typography, Chip, LinearProgress } from '@mui/material';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ShieldIcon from '@mui/icons-material/Shield';

export const PromoterPledgeGauge = ({
  promoterHolding = 0,
  pledgePercentOfPromoter = 0,
  pledgePercentOfTotal = 0,
  riskCategory = 'NO_PLEDGE'
}) => {
  const isProfessionallyManaged = Number(promoterHolding) === 0;
  const pledgeOfPromoter = Number(pledgePercentOfPromoter || 0);
  const pledgeOfTotal = Number(pledgePercentOfTotal || 0);

  // Status styling
  let badgeColor = 'success';
  let badgeText = 'Clean / No Pledge';
  let barColor = '#10b981';

  if (isProfessionallyManaged) {
    badgeColor = 'info';
    badgeText = 'Professionally Managed (0% Promoter)';
    barColor = '#06b6d4';
  } else if (riskCategory === 'CRITICAL_PLEDGE_RISK' || pledgeOfPromoter >= 20 || pledgeOfTotal >= 10) {
    badgeColor = 'error';
    badgeText = 'Critical Pledge Risk (≥ 20%)';
    barColor = '#ef4444';
  } else if (riskCategory === 'MODERATE_PLEDGE' || pledgeOfPromoter >= 5) {
    badgeColor = 'warning';
    badgeText = 'Moderate Pledge (5% - 20%)';
    barColor = '#f59e0b';
  } else if (pledgeOfPromoter > 0) {
    badgeColor = 'success';
    badgeText = 'Low Pledge (< 5%)';
    barColor = '#10b981';
  }

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2,
        bgcolor: 'rgba(255, 255, 255, 0.02)',
        border: '1px solid',
        borderColor: pledgeOfPromoter >= 20 ? 'rgba(239, 68, 68, 0.3)' : 'divider'
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <ShieldIcon fontSize="small" sx={{ color: barColor }} />
          <Typography variant="subtitle2" fontWeight={600}>
            Promoter Encumbrance & Pledge
          </Typography>
        </Box>
        <Chip
          size="small"
          label={badgeText}
          color={badgeColor}
          variant={badgeColor === 'error' ? 'filled' : 'outlined'}
          icon={pledgeOfPromoter >= 20 ? <WarningAmberIcon /> : <CheckCircleOutlineIcon />}
          sx={{ fontSize: '0.72rem', fontWeight: 700 }}
        />
      </Box>

      {isProfessionallyManaged ? (
        <Typography variant="caption" color="text.secondary">
          This company is institutionally owned and professionally managed with zero promoter holding. Promoter pledge risk is not applicable.
        </Typography>
      ) : (
        <>
          <Box sx={{ mb: 1 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" color="text.secondary">
                Pledged as % of Promoter Stake
              </Typography>
              <Typography variant="caption" fontWeight={700} color={pledgeOfPromoter >= 20 ? '#ef4444' : 'text.primary'}>
                {pledgeOfPromoter.toFixed(2)}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={Math.min(pledgeOfPromoter, 100)}
              sx={{
                height: 8,
                borderRadius: 4,
                bgcolor: 'rgba(255, 255, 255, 0.08)',
                '& .MuiLinearProgress-bar': {
                  bgcolor: barColor,
                  borderRadius: 4
                }
              }}
            />
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 1.5, pt: 1, borderTop: '1px dashed rgba(255,255,255,0.08)' }}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Promoter Stake
              </Typography>
              <Typography variant="body2" fontWeight={700}>
                {Number(promoterHolding).toFixed(2)}%
              </Typography>
            </Box>
            <Box sx={{ textAlign: 'right' }}>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                Pledged as % of Total Equity
              </Typography>
              <Typography variant="body2" fontWeight={700} color={pledgeOfTotal >= 10 ? '#ef4444' : 'text.primary'}>
                {pledgeOfTotal.toFixed(2)}%
              </Typography>
            </Box>
          </Box>
        </>
      )}
    </Box>
  );
};

export default PromoterPledgeGauge;

