import type { Preview } from "@storybook/nextjs-vite";
import "../src/app/globals.css";

const preview: Preview = {
  parameters: {
    backgrounds: {
      default: "Workspace",
      values: [
        { name: "Workspace", value: "#f6f7f9" },
        { name: "Light", value: "#ffffff" },
        { name: "Dark", value: "#111827" },
      ],
    },
    controls: {
      expanded: true,
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    docs: {
      toc: true,
    },
    layout: "centered",
  },
  tags: ["autodocs"],
};

export default preview;
