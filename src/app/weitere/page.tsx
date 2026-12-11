import type { Metadata } from "next";
import { AlbumBrowser } from "@/components/AlbumBrowser";
import { albumCards } from "@/lib/cards";
import { isOtherAlbum } from "@/lib/format";
import { getAlbums } from "@/lib/immich";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Off-Court" };

export default async function Other() {
  const albums = (await getAlbums()).filter((a) => isOtherAlbum(a.name));
  const cards = await albumCards(albums);
  return (
    <>
      <section className="hero small">
        <p className="eyebrow">Off-Court</p>
        <h1>Abseits vom Spielfeld.</h1>
        <p className="lead">Natur und andere Bilder, die nichts mit Unihockey zu tun haben.</p>
      </section>
      {cards.length ? <AlbumBrowser cards={cards} base="/weitere" /> : <p className="empty">Noch keine weiteren Fotos.</p>}
    </>
  );
}
