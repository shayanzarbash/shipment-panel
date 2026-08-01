import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import type { ExceptionSeverity } from "@/src/entities";
import { StatusBadge, getExceptionSeverityTone } from "./status-badge";

const severityLevels = [
  "low",
  "medium",
  "high",
  "critical",
] as const satisfies ExceptionSeverity[];

const severityLabels: Record<ExceptionSeverity, string> = {
  critical: "Critical",
  high: "High",
  low: "Low",
  medium: "Medium",
};

const severityDescriptions: Record<ExceptionSeverity, string> = {
  critical: "Immediate supervisor attention required.",
  high: "Operational impact likely without action.",
  low: "Monitor and resolve during normal workflow.",
  medium: "Needs review but is not currently blocking.",
};

interface ExceptionSeverityIndicatorStoryArgs {
  severity: ExceptionSeverity;
}

function ExceptionSeverityIndicatorStory({
  severity,
}: ExceptionSeverityIndicatorStoryArgs) {
  const label = severityLabels[severity];

  return (
    <StatusBadge
      aria-label={`Exception severity: ${label}. ${severityDescriptions[severity]}`}
      tone={getExceptionSeverityTone(severity)}
    >
      {label}
    </StatusBadge>
  );
}

const meta = {
  title: "Shipment Operations/Exception Severity Indicator",
  component: ExceptionSeverityIndicatorStory,
  args: {
    severity: "medium",
  },
  argTypes: {
    severity: {
      control: "select",
      description: "Exception severity level rendered with text, marker, and tone.",
      options: severityLevels,
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          "Severity indicators communicate operational risk with visible text, shape, and accessible descriptions. Color reinforces meaning but is never the only signal.",
      },
    },
  },
} satisfies Meta<typeof ExceptionSeverityIndicatorStory>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const AllSeverities: Story = {
  render: () => (
    <div className="grid max-w-lg gap-3">
      {severityLevels.map((severity) => (
        <div
          className="grid gap-2 rounded-md border border-[#d8dee6] bg-white p-3 sm:grid-cols-[120px_1fr]"
          key={severity}
        >
          <ExceptionSeverityIndicatorStory severity={severity} />
          <p className="text-sm text-[#5b6675]">
            {severityDescriptions[severity]}
          </p>
        </div>
      ))}
    </div>
  ),
};

export const MissingSeverityFallback: Story = {
  parameters: {
    docs: {
      description: {
        story:
          "Use a neutral fallback when optional severity data is unavailable. The visible label avoids relying on an empty color token.",
      },
    },
  },
  render: () => (
    <StatusBadge aria-label="Exception severity: Not provided" tone="neutral">
      Not provided
    </StatusBadge>
  ),
};
