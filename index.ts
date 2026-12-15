import { registerRootComponent } from "expo";

import App from "./App";
import QaApp from "./QaApp";

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
const Root = process.env.EXPO_PUBLIC_WEATHERTRIP_QA === "1" ? QaApp : App;
registerRootComponent(Root);
