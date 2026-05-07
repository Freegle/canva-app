import type { Configuration } from "webpack";
import { DefinePlugin, optimize } from "webpack";
import type { Configuration as DevServerConfiguration } from "webpack-dev-server";
import path from "path";
import TerserPlugin from "terser-webpack-plugin";
import { config } from "dotenv";

config();

const isProduction = process.env.NODE_ENV === "production";
const port = parseInt(process.env.CANVA_APP_PORT || "8080", 10);
const appOrigin = process.env.CANVA_APP_ORIGIN;
const enableHmr = process.env.CANVA_APP_HMR === "true" && !!appOrigin;

const devServer: DevServerConfiguration = {
  server: "http",
  host: "localhost",
  port,
  allowedHosts: appOrigin
    ? ["localhost", new URL(appOrigin).hostname]
    : ["localhost"],
  historyApiFallback: {
    rewrites: [{ from: /^\/$/, to: "/app.js" }],
  },
  client: { logging: "error" },
  ...(appOrigin && {
    headers: {
      "Access-Control-Allow-Origin": appOrigin,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Private-Network": "true",
    },
  }),
  ...(!enableHmr && { webSocketServer: false }),
};

const webpackConfig: Configuration & DevServerConfiguration = {
  mode: isProduction ? "production" : "development",
  entry: { app: path.join(__dirname, "src", "index.tsx") },
  target: "web",
  resolve: {
    alias: {
      styles: path.resolve(__dirname, "styles"),
    },
    extensions: [".ts", ".tsx", ".js", ".css"],
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        exclude: /node_modules/,
        use: { loader: "ts-loader", options: { transpileOnly: true } },
      },
      {
        test: /\.css$/,
        exclude: /node_modules/,
        use: [
          "style-loader",
          { loader: "css-loader", options: { modules: true } },
          {
            loader: "postcss-loader",
            options: { postcssOptions: { plugins: [require("cssnano")({ preset: "default" })] } },
          },
        ],
      },
      {
        test: /\.css$/,
        include: /node_modules/,
        use: ["style-loader", "css-loader"],
      },
    ],
  },
  optimization: {
    minimizer: [
      new TerserPlugin({
        terserOptions: { format: { ascii_only: true } },
      }),
    ],
  },
  output: {
    filename: "[name].js",
    path: path.resolve(__dirname, "dist"),
    clean: true,
  },
  plugins: [
    new DefinePlugin({ BACKEND_HOST: JSON.stringify("") }),
    new optimize.LimitChunkCountPlugin({ maxChunks: 1 }),
  ],
  ...(!isProduction && { devtool: "source-map", devServer }),
};

export default webpackConfig;
