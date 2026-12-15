import type { NavigatorScreenParams } from '@react-navigation/native';

export type BottomTabParamList = {
  Weather: { cityId?: string } | undefined;
  Favorites: undefined;
  CreateTrip: undefined;
  Trips: undefined;
  Settings: undefined;
};

export type RootStackParamList = {
  Main: NavigatorScreenParams<BottomTabParamList> | undefined;
  Search: undefined;
  PackingList: {
    tripId: string;
  };
};