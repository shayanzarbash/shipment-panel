import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          alignItems: "center",
          background: "#476887",
          color: "white",
          display: "flex",
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: 60,
          fontWeight: 700,
          height: "100%",
          justifyContent: "center",
          width: "100%",
        }}
      >
        SO
      </div>
    ),
    size,
  );
}
