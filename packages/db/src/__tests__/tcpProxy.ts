import net from "node:net";

export type TcpProxy = {
  url: string;
  /**
   * The database stops answering, the way it does when it crashes or the network drops
   * packets: connections stay open but nothing comes back. Connections open at this
   * point never answer again, like the server-side end of a half-open socket.
   */
  blackhole: () => void;
  /** New connections reach the database again. */
  restore: () => void;
  /** Resets every open connection, as a client sees a crashed peer or a TCP timeout. */
  resetAll: () => void;
  close: () => Promise<void>;
};

type Link = { client: net.Socket; upstream: net.Socket; dead: boolean };

export const startTcpProxy = async (databaseUrl: string): Promise<TcpProxy> => {
  const target = new URL(databaseUrl);
  const links = new Set<Link>();
  let blackholed = false;

  const server = net.createServer((client) => {
    const upstream = net.connect(Number(target.port || 5432), target.hostname);
    const link: Link = { client, upstream, dead: blackholed };
    links.add(link);

    client.on("data", (chunk) => {
      if (!link.dead) {
        upstream.write(chunk);
      }
    });
    upstream.on("data", (chunk) => {
      if (!link.dead) {
        client.write(chunk);
      }
    });

    const close = () => {
      links.delete(link);
      client.destroy();
      upstream.destroy();
    };
    client.on("error", close);
    upstream.on("error", close);
    client.on("close", close);
    // A dead link keeps the client side open after the database hangs up, like a half-open socket.
    upstream.on("close", () => {
      if (!link.dead) {
        close();
      }
    });
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as net.AddressInfo;

  const url = new URL(databaseUrl);
  url.hostname = "127.0.0.1";
  url.port = String(port);

  return {
    url: url.toString(),
    blackhole: () => {
      blackholed = true;
      for (const link of links) {
        link.dead = true;
      }
    },
    restore: () => {
      blackholed = false;
    },
    resetAll: () => {
      for (const link of links) {
        link.client.resetAndDestroy();
        link.upstream.destroy();
      }
      links.clear();
    },
    close: async () => {
      for (const link of links) {
        link.client.destroy();
        link.upstream.destroy();
      }
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
};
