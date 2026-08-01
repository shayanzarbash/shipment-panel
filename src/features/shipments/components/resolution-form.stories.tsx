import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ResolutionForm, type ResolutionFormMessages } from "./resolution-form";

const messages: ResolutionFormMessages = {
  alreadyResolved: "This exception has already been resolved.",
  conflict: "Another operator resolved this exception before your update completed.",
  failed: "Resolution could not be submitted. Try again when the service is available.",
  fieldset: "Resolve shipment exception",
  networkReadOnly: "Offline read-only mode is active.",
  networkReadOnlyAction: "Read-only while offline",
  networkUnavailable: "Resolution actions are disabled while offline.",
  note: "Resolution note",
  noteMaxLength: "Resolution note must be 1,000 characters or less.",
  noteMinLength: "Resolution note must be at least 8 characters.",
  noteRequired: "Enter a resolution note.",
  notAllowed: "Not allowed",
  permissionDenied: "Your role cannot resolve shipment exceptions.",
  resolved: "Resolved",
  submit: "Resolve exception",
  submitting: "Submitting resolution.",
  success: "Exception resolved successfully.",
  unsaved: "You have unsaved resolution notes.",
};

const longNote =
  "Carrier confirmed recovery plan, dock appointment rebooked, consignee notified, and final delivery ETA moved to the next available operations window.";

const meta = {
  title: "Shipment Operations/Resolution Form",
  component: ResolutionForm,
  args: {
    canResolveException: true,
    exceptionId: "exception-story-1",
    initialValue: "",
    isOffline: false,
    isPending: false,
    isResolved: false,
    messages,
    onResolve: async () => undefined,
  },
  argTypes: {
    canResolveException: {
      control: "boolean",
      description: "Frontend authorization state. Backend authorization is still required.",
    },
    initialValue: {
      control: "text",
      description: "Initial note value used to validate long or prefilled content.",
    },
    isOffline: {
      control: "boolean",
      description: "Disables mutation controls and explains read-only mode.",
    },
    isPending: {
      control: "boolean",
      description: "Mutation loading state reflected by disabled controls and aria-busy.",
    },
    isResolved: {
      control: "boolean",
      description: "Resolved exceptions cannot be submitted again.",
    },
    messages: {
      table: {
        disable: true,
      },
    },
    onResolve: {
      table: {
        disable: true,
      },
    },
  },
  decorators: [
    (Story) => (
      <div className="w-[min(420px,calc(100vw-48px))] rounded-md border border-[#d8dee6] bg-white p-4">
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: {
      description: {
        component:
          "Keyboard-accessible exception resolution workflow. Required fields, validation errors, offline/read-only explanations, submission state, and success feedback are exposed programmatically and visibly.",
      },
    },
  },
} satisfies Meta<typeof ResolutionForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Loading: Story = {
  args: {
    initialStatusMessage: "Preparing resolution workflow.",
  },
};

export const Submitting: Story = {
  args: {
    initialValue: longNote,
    initialStatusMessage: messages.submitting,
    isPending: true,
  },
};

export const ValidationError: Story = {
  args: {
    initialNoteError: messages.noteMinLength,
    initialValue: "late",
  },
};

export const ConflictError: Story = {
  args: {
    initialRootError: messages.conflict,
    initialValue: longNote,
  },
};

export const NetworkError: Story = {
  args: {
    initialRootError: messages.failed,
    initialValue: longNote,
  },
};

export const Success: Story = {
  args: {
    initialStatusMessage: messages.success,
  },
};

export const ReadOnly: Story = {
  args: {
    initialValue: longNote,
    isResolved: true,
  },
};

export const Disabled: Story = {
  args: {
    canResolveException: false,
    initialValue: longNote,
  },
};

export const Offline: Story = {
  args: {
    initialValue: longNote,
    isOffline: true,
  },
};

export const VeryLongNote: Story = {
  args: {
    initialValue:
      "Shipment exception was reviewed after multiple carrier updates, consignee callbacks, and appointment changes. ".repeat(
        8,
      ),
  },
};
