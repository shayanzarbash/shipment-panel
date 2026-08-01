import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import {
  ShipmentGridEmptyState,
  ShipmentGridErrorState,
} from "./grid-states";

const meta = {
  title: "Shipment Operations/Grid States",
  component: ShipmentGridEmptyState,
  args: {
    description: "Shipments will appear here once matching operational data is available.",
    title: "No shipments",
  },
  parameters: {
    docs: {
      description: {
        component:
          "Reusable grid fallback states for empty and failed shipment-list experiences. Messages are plain language, keyboard actions are native buttons, and error states use role=alert.",
      },
    },
  },
} satisfies Meta<typeof ShipmentGridEmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const NoShipments: Story = {};

export const NoMatchingFilters: Story = {
  args: {
    actionLabel: "Clear filters",
    description: "No shipments match the selected status, priority, or exception filters.",
    onAction: () => undefined,
    title: "No matching shipments",
  },
};

export const NoSearchResults: Story = {
  args: {
    actionLabel: "Reset search",
    description:
      "No shipment references, tracking numbers, carriers, or locations matched this search.",
    onAction: () => undefined,
    title: "No search results",
  },
};

export const InitialEmptyWorkspace: Story = {
  args: {
    description:
      "Apply operational filters or wait for shipment synchronization to populate the workspace.",
    title: "Workspace ready",
  },
};

export const NetworkError: Story = {
  render: () => (
    <ShipmentGridErrorState
      description="Shipment data could not be refreshed. Previously loaded data may still be available."
      onRetry={() => undefined}
      retryLabel="Retry"
      title="Network connection interrupted"
    />
  ),
};

export const AuthorizationError: Story = {
  render: () => (
    <ShipmentGridErrorState
      description="Your current role does not allow access to this shipment workspace."
      onRetry={() => undefined}
      retryLabel="Refresh permissions"
      title="Access unavailable"
    />
  ),
};

export const ValidationError: Story = {
  render: () => (
    <ShipmentGridErrorState
      description="One or more filters are invalid. Adjust the filters and try again."
      onRetry={() => undefined}
      retryLabel="Review filters"
      title="Filters need attention"
    />
  ),
};

export const ServerError: Story = {
  render: () => (
    <ShipmentGridErrorState
      description="The shipment service is temporarily unavailable. Retry once service health recovers."
      onRetry={() => undefined}
      retryLabel="Retry"
      title="Shipment service unavailable"
    />
  ),
};

export const UnknownError: Story = {
  render: () => (
    <ShipmentGridErrorState
      description="Something unexpected happened while loading shipments."
      onRetry={() => undefined}
      retryLabel="Try again"
      title="Unable to load shipments"
    />
  ),
};
