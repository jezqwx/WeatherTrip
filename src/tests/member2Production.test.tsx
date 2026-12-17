import { act } from "react";
import { createRoot } from "test-renderer";
import { Provider } from "react-redux";
import db from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { PersistenceGate } from "../providers/PersistenceGate";
import { WeatherProvider, useWeatherContext } from "../providers/WeatherProvider";
import { createAppStore, store } from "../store/store";
import { createPersistenceSession } from "../store/persistenceSession";
import { createWorkspaceActions } from "../store/workspaceAdapter";
import { empty } from "../services/workspace";
import { locate } from "../services/location";
import { user } from "../services/storage";
import { fetchForecast } from "../services/weather/forecastApi";
import { restoreLocal } from "../store/slices/tripSlice";

// Use React Redux's real CommonJS entry for Jest's alternate renderer.
jest.mock("react-redux", () => jest.requireActual("react-redux/alternate-renderers"));
jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("@react-native-community/netinfo", () => ({ addEventListener: jest.fn() }));
jest.mock("expo-location", () => ({}));
jest.mock("../services/location", () => ({
  ...jest.requireActual("../services/location"), locate: jest.fn(),
}));
jest.mock("../services/weather/forecastApi", () => ({ fetchForecast: jest.fn() }));
jest.mock("react-native-safe-area-context", () =>
  jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

const place = { name: "Алматы", latitude: 43, longitude: 76 };
const saved = { ...empty, selected: place, favorites: [place] };
let root: ReturnType<typeof createRoot>;
const stopNetwork = jest.fn();

beforeEach(async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  jest.clearAllMocks();
  await db.clear();
  store.dispatch(restoreLocal(empty));
  root = createRoot();
  jest.mocked(NetInfo.addEventListener).mockImplementation((notify) => {
    notify({ isConnected: true, isInternetReachable: true } as Parameters<typeof notify>[0]);
    return stopNetwork;
  });
  jest.mocked(locate).mockResolvedValue({ status: "denied" });
  jest.mocked(fetchForecast).mockRejectedValue(Error("network"));
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
});

function Consumer() {
  return useWeatherContext().report?.source ?? "waiting";
}

function tree(session: ReturnType<typeof createPersistenceSession>) {
  return (
    <Provider store={store}>
      <PersistenceGate session={session}>
        <WeatherProvider>
          <Consumer />
          <Consumer />
        </WeatherProvider>
      </PersistenceGate>
    </Provider>
  );
}

test("remount during hydration shares one read and starts only one weather session", async () => {
  let finish!: (value: typeof saved) => void;
  const pending = new Promise<typeof saved>((resolve) => { finish = resolve; });
  const read = jest.spyOn(user, "read").mockReturnValueOnce(pending);
  const write = jest.spyOn(user, "write");
  const session = createPersistenceSession(store);
  await act(async () => root.render(tree(session)));
  await act(async () => root.render(<></>));
  await act(async () => root.render(tree(session)));
  expect(read).toHaveBeenCalledTimes(1);
  expect(locate).not.toHaveBeenCalled();
  expect(fetchForecast).not.toHaveBeenCalled();
  expect(NetInfo.addEventListener).not.toHaveBeenCalled();
  await act(async () => finish(saved));
  expect(store.getState().trip).toEqual(saved);
  expect(write).not.toHaveBeenCalled();
  expect(locate).not.toHaveBeenCalled();
  expect(NetInfo.addEventListener).toHaveBeenCalledTimes(1);
  expect(fetchForecast).toHaveBeenCalledTimes(1);
  expect(fetchForecast).toHaveBeenCalledWith(place);
  await act(async () => root.render(<></>));
  expect(stopNetwork).toHaveBeenCalledTimes(1);
});

test("fresh install enables GPS only after a successful empty read", async () => {
  const session = createPersistenceSession(store);
  await act(async () => root.render(tree(session)));
  expect(session.getSnapshot()).toBe("ready");
  expect(locate).toHaveBeenCalledTimes(1);
  expect(fetchForecast).not.toHaveBeenCalled();
});

test("read failure blocks navigation and retries without replacing saved data", async () => {
  await user.write(saved);
  jest.mocked(db.getItem).mockRejectedValueOnce(Error("disk"));
  const writes = jest.spyOn(user, "write");
  const session = createPersistenceSession(store);
  await act(async () => root.render(tree(session)));
  expect(session.getSnapshot()).toBe("readError");
  expect(NetInfo.addEventListener).not.toHaveBeenCalled();
  expect(locate).not.toHaveBeenCalled();
  expect(writes).not.toHaveBeenCalled();
  await act(async () => session.retryRead());
  expect(session.getSnapshot()).toBe("ready");
  expect(store.getState().trip).toEqual(saved);
  expect(writes).not.toHaveBeenCalled();
});

test("corrupt data remains untouched until explicit recovery", async () => {
  await user.write(saved);
  await user.write(empty);
  await db.setItem("@weathertrip/v1/user", "{");
  const session = createPersistenceSession(store);
  await act(async () => root.render(tree(session)));
  expect(session.getSnapshot()).toBe("readError");
  expect(await db.getItem("@weathertrip/v1/user")).toBe("{");
  await act(async () => session.restoreBackup());
  expect(store.getState().trip).toEqual(saved);
  expect(await user.read()).toEqual(saved);
});

test("write failure survives remount and retry saves the latest edit without rehydrating", async () => {
  await user.write(saved);
  const session = createPersistenceSession(store);
  const actions = createWorkspaceActions(store);
  await act(async () => root.render(tree(session)));
  jest.mocked(db.setItem).mockRejectedValueOnce(Error("disk"));
  await act(async () => {
    actions.settings.change({ units: "F" });
    await session.flush();
  });
  expect(session.getSnapshot()).toBe("writeError");
  expect(stopNetwork).not.toHaveBeenCalled();
  await act(async () => root.render(<></>));
  await act(async () => root.render(tree(session)));
  expect(session.getSnapshot()).toBe("writeError");
  expect(store.getState().trip.settings.units).toBe("F");
  expect((await user.read())?.settings.units).toBe("C");
  await act(async () => {
    session.retryWrite();
    await session.flush();
  });
  expect((await user.read())?.settings.units).toBe("F");
  expect(session.getSnapshot()).toBe("ready");
});

test("replaying subscriptions retains one bridge and detaches on last cleanup", async () => {
  const target = createAppStore();
  const session = createPersistenceSession(target);
  const read = jest.spyOn(user, "read");
  const write = jest.spyOn(user, "write");
  const first = session.subscribe(jest.fn());
  first();
  const stop = session.subscribe(jest.fn());
  const extra = session.subscribe(jest.fn());
  await act(async () => {});
  expect(read).toHaveBeenCalledTimes(1);
  extra();
  const actions = createWorkspaceActions(target);
  actions.favorites.toggle(place);
  await session.flush();
  expect(write).toHaveBeenCalledTimes(1);
  stop();
  actions.favorites.toggle(place);
  await session.flush();
  expect(write).toHaveBeenCalledTimes(1);
});
