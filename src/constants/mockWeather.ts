export type WeatherCondition =
  | 'sunny'
  | 'cloudy'
  | 'rainy'
  | 'snowy';

export type WeatherDay = {
  id: string;
  date: Date;
  temperature: number;
  feelsLike: number;
  max: number;
  min: number;
  humidity: number;
  wind: number;
  rain: number;
  condition: WeatherCondition;
};

const conditions: WeatherCondition[] = [
  'sunny',
  'cloudy',
  'rainy',
  'sunny',
  'snowy',
  'cloudy',
  'sunny',
];

const temperatures = [18, 15, 12, 17, -2, 10, 16];

export const mockWeather: WeatherDay[] =
  temperatures.map((temperature, index) => {
    const date = new Date();

    date.setDate(date.getDate() + index);

    return {
      id: String(index),
      date,
      temperature,
      feelsLike: temperature - 2,
      max: temperature + 3,
      min: temperature - 6,
      humidity: [42, 56, 82, 38, 75, 62, 44][index],
      wind: [3, 5, 7, 2, 6, 4, 3][index],
      rain: [5, 30, 85, 10, 70, 35, 5][index],
      condition: conditions[index],
    };
  });

export const hourlyWeather = [
  { time: '08:00', offset: -5 },
  { time: '10:00', offset: -3 },
  { time: '12:00', offset: 0 },
  { time: '14:00', offset: 3 },
  { time: '16:00', offset: 2 },
  { time: '18:00', offset: 0 },
  { time: '20:00', offset: -2 },
  { time: '22:00', offset: -4 },
];