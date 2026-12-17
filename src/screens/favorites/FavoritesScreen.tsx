import React from 'react';
import { useTranslation } from 'react-i18next';
import PlaceholderScreen from '../../components/common/PlaceholderScreen';

export default function FavoritesScreen() {
  const { t } = useTranslation();

  return <PlaceholderScreen title={t('navigation.favorites')} />;
}