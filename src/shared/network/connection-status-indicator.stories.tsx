import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ConnectionStatusIndicator } from "./connection-status-indicator";

type ConnectionState =
  | "connectionLost"
  | "offline"
  | "online"
  | "reconnecting"
  | "synchronizing";

const labels = {
  connectionLost: "Connection lost",
  lastOnline: (date: string) => `Last synchronized ${date}`,
  live: "Viewing live shipment data",
  offline: "Offline",
  online: "Online",
  readOnly: "Viewing previously loaded data. Changes are disabled.",
  reconnecting: "Reconnecting",
  refreshing: "Refreshing shipment data automatically.",
  synchronizing: "Synchronizing",
};

interface ConnectionStatusStoryArgs {
  connectionType?: string;
  state: ConnectionState;
}

function ConnectionStatusStory({
  connectionType,
  state,
}: ConnectionStatusStoryArgs) {
  const status = {
    connectionType,
    isOffline: state === "offline",
    isOnline:
      state === "online" ||
      state === "reconnecting" ||
      state === "synchronizing",
    isReconnecting: state === "reconnecting",
    isSynchronizing: state === "synchronizing",
    lastOnlineAt:
      state === "online" ? new Date("2026-08-01T08:30:00.000Z") : undefined,
  };

  return (
    <div className="w-[min(520px,calc(100vw-48px))]">
      <ConnectionStatusIndicator
        labels={labels}
        lastOnlineLabel="Last synchronized Aug 1, 2026, 8:30 AM"
        status={status}
      />
    </div>
  );
}

const meta = {
  title: "Shipment Operations/Connection Status Indicator",
  component: ConnectionStatusStory,
  args: {
    connectionType: "4g",
    state: "online",
  },
  argTypes: {
    connectionType: {
      control: "text",
      description: "Browser network effectiveType when available.",
    },
    state: {
      control: "select",
      description: "Connectivity state announced through role=status.",
      options: ["online", "offline", "reconnecting", "synchronizing", "connectionLost"],
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Persistent non-blocking connectivity indicator. It announces meaningful state changes politely and explains whether the workspace is live, cached, read-only, or synchronizing.",
      },
    },
  },
} satisfies Meta<typeof ConnectionStatusStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Online: Story = {};

export const Offline: Story = {
  args: {
    connectionType: undefined,
    state: "offline",
  },
};

export const Reconnecting: Story = {
  args: {
    state: "reconnecting",
  },
};

export const Synchronizing: Story = {
  args: {
    state: "synchronizing",
  },
};

export const ConnectionLost: Story = {
  args: {
    connectionType: undefined,
    state: "connectionLost",
  },
};

export const NarrowLayout: Story = {
  parameters: {
    viewport: {
      defaultViewport: "mobile1",
    },
  },
  render: () => (
    <div className="w-64">
      <ConnectionStatusIndicator
        labels={labels}
        status={{
          connectionType: "3g",
          isOffline: false,
          isOnline: true,
          isReconnecting: true,
        }}
      />
    </div>
  ),
};
