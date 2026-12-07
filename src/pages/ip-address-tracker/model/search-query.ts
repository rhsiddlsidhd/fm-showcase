export type SearchQuery = {
  kind: "ipv4" | "ipv6" | "domain";
  value: string;
};

const isIpv4 = (value: string) => {
  const octets = value.split(".");

  return (
    octets.length === 4 &&
    octets.every(
      (octet) => /^(0|[1-9]\d{0,2})$/.test(octet) && Number(octet) <= 255,
    )
  );
};

const isIpv6 = (value: string) => {
  let address = value;

  if (address.includes(".")) {
    const lastColon = address.lastIndexOf(":");
    const ipv4 = address.slice(lastColon + 1);
    if (lastColon < 0 || !isIpv4(ipv4)) return false;

    const octets = ipv4.split(".").map(Number);
    const high = ((Number(octets[0]) << 8) | Number(octets[1])).toString(16);
    const low = ((Number(octets[2]) << 8) | Number(octets[3])).toString(16);
    address = `${address.slice(0, lastColon + 1)}${high}:${low}`;
  }

  const compressionIndex = address.indexOf("::");
  if (address.includes(":::")) return false;
  if (
    compressionIndex !== -1 &&
    address.indexOf("::", compressionIndex + 2) !== -1
  ) {
    return false;
  }

  const compressed = compressionIndex !== -1;
  if (compressed) {
    const left = address.slice(0, compressionIndex);
    const right = address.slice(compressionIndex + 2);
    if (
      left.startsWith(":") ||
      left.endsWith(":") ||
      right.startsWith(":") ||
      right.endsWith(":")
    ) {
      return false;
    }
  }
  const groups = compressed
    ? [
        ...address.slice(0, compressionIndex).split(":").filter(Boolean),
        ...address
          .slice(compressionIndex + 2)
          .split(":")
          .filter(Boolean),
      ]
    : address.split(":");

  return (
    groups.every((group) => /^[\da-fA-F]{1,4}$/.test(group)) &&
    (compressed ? groups.length < 8 : groups.length === 8)
  );
};

const isDomain = (value: string) => {
  if (value.length > 253) return false;

  const labels = value.split(".");
  return (
    labels.length >= 2 &&
    !/^\d+$/.test(labels.at(-1) ?? "") &&
    labels.every(
      (label) =>
        label.length <= 63 &&
        /^[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(label),
    )
  );
};

export const parseSearchQuery = (input: string): SearchQuery | null => {
  const value = input.trim();
  if (!value) return null;

  if (isIpv4(value)) return { kind: "ipv4", value };
  if (isIpv6(value)) return { kind: "ipv6", value };
  if (isDomain(value)) return { kind: "domain", value };
  return null;
};
