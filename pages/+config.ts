import type { Config } from "vike/types";
import vikeReact from "vike-react/config";

// Default config (can be overridden by pages)
// https://vike.dev/config

const config: Config = {
  // https://vike.dev/head-tags
  title: "NERDS Wildlife Log",
  description: "A shared log of wildlife observations from live streams",

  extends: [vikeReact],
};

export default config;
