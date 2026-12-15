// Only the QA preview is linked to the personal Expo project.
module.exports = ({ config }) => {
  if (process.env.EXPO_PUBLIC_WEATHERTRIP_QA !== '1') return config;
  return {
    ...config,
    name: 'WeatherTrip QA',
    owner: 'yerkesha',
    slug: 'weathertrip-member3-qa',
    android: { ...config.android, package: 'com.yerkesha.weathertrip.qa' },
    extra: { ...config.extra, eas: { projectId: '2e2f149b-5d5e-4d19-987e-b3164767f753' } },
  };
};
