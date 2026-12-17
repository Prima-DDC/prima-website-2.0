import Image from "next/image";
import { LogoBadge } from "./LogoBadge";
import { getActiveTheme } from "./settings";

/**
 * The company logo, wearing the ornament of whichever holiday dressing is
 * in force. With no dressing it is exactly the plain logo.
 */
export async function ThemedLogo({
  alt,
  width,
  height,
  className,
  priority = false,
}: {
  alt: string;
  width: number;
  height: number;
  className?: string;
  priority?: boolean;
}) {
  const theme = await getActiveTheme();

  return (
    <span className="relative inline-block">
      <Image
        src="/logo.png"
        alt={alt}
        width={width}
        height={height}
        priority={priority}
        className={className}
      />
      {theme ? <LogoBadge theme={theme.key} /> : null}
    </span>
  );
}
