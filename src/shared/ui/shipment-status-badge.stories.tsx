import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ShipmentStatus } from "@/src/entities";
import { StatusBadge, getShipmentStatusTone } from "./status-badge";

const shipmentStatuses = [
  "draft",
  "booked",
  "pending_pickup",
  "in_transit",
  "at_hub",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned",
  "delayed",
  "exception",
] as const satisfies ShipmentStatus[];

const shipmentStatusLabels: Record<ShipmentStatus, string> = {
  at_hub: "At hub",
  booked: "Booked",
  cancelled: "Cancelled",
  delayed: "Delayed",
  delivered: "Delivered",
  draft: "Draft",
  exception: "Exception",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  pending_pickup: "Pending pickup",
  returned: "Returned",
};

interface ShipmentStatusBadgeStoryArgs {
  ariaLabelPrefix: string;
  status: ShipmentStatus;
}

function ShipmentStatusBadgeStory({
  ariaLabelPrefix,
  status,
}: ShipmentStatusBadgeStoryArgs) {
  const label = shipmentStatusLabels[status];

  return (
    <StatusBadge
      aria-label={`${ariaLabelPrefix}: ${label}`}
      tone={getShipmentStatusTone(status)}
    >
      {label}
    </StatusBadge>
  );
}

const meta = {
  title: "Shipment Operations/Shipment Status Badge",
  component: ShipmentStatusBadgeStory,
  args: {
    ariaLabelPrefix: "Shipment status",
    status: "in_transit",
  },
  argTypes: {
    ariaLabelPrefix: {
      control: "text",
      description: "Screen-reader prefix that clarifies what the badge represents.",
    },
    status: {
      control: "select",
      description: "Domain shipment status mapped to the production badge tone.",
      options: shipmentStatuses,
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Compact shipment status treatment used in grids and detail views. Every state includes visible text, an accessible label, and a non-color dot marker so meaning is not conveyed by color alone.",
      },
    },
  },
} satisfies Meta<typeof ShipmentStatusBadgeStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllStatuses: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Shows the full shipment lifecycle, including warning and exception states. This is the canonical visual reference for operational status tokens.",
      },
    },
  },
  render: () => (
    <div className="grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
      {shipmentStatuses.map((status) => (
        <div
          className="flex items-center justify-between gap-4 rounded-md border border-[#d8dee6] bg-white p-3"
          key={status}
        >
          <span className="text-sm text-[#3f4b5a]">{shipmentStatusLabels[status]}</span>
          <ShipmentStatusBadgeStory
            ariaLabelPrefix="Shipment status"
            status={status}
          />
        </div>
      ))}
    </div>
  ),
};

export const LongOperationalContext: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Validates truncation and layout stability when a badge is rendered beside unusually long shipment references.",
      },
    },
  },
  render: () => (
    <div className="flex w-72 items-center gap-3 rounded-md border border-[#d8dee6] bg-white p-3">
      <span className="min-w-0 flex-1 truncate text-sm text-[#17202a]">
        SHP-2026-NORTH-ATLANTIC-PRIORITY-EXCEPTION-00000048291
      </span>
      <ShipmentStatusBadgeStory
        ariaLabelPrefix="Shipment status"
        status="exception"
      />
    </div>
  ),
};

export const UnknownStatusFallback: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Documents the neutral fallback style to use if a future status reaches the UI before a dedicated tone is added.",
      },
    },
  },
  render: () => (
    <StatusBadge aria-label="Shipment status: Unknown" tone="neutral">
      Unknown
    </StatusBadge>
  ),
};
