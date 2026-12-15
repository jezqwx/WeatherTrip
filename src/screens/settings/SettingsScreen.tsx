import React from 'react';
import { useTranslation } from 'react-i18next';
import PlaceholderScreen from '../../components/common/PlaceholderScreen';

export default function SettingsScreen() {
  const { t } = useTranslation();

  return <PlaceholderScreen title={t('navigation.settings')} />;
}