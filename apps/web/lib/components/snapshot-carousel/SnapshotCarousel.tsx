"use client";

import { useEffect, useId, useState } from "react";

import { ButtonSkeleton } from "@ovr/ui/components/button";
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@ovr/ui/components/carousel";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { SnapshotCardSkeleton } from "@/lib/components/snapshot-grid/SnapshotCard";

const PAGE_SKELETON_COUNT = 6;
const LOAD_MORE_PAGES_AHEAD = 2;
const ITEM_CLASS_NAME = "grid basis-1/2 md:basis-1/3 lg:basis-1/4 xl:basis-1/6";

const DEFAULT_SKELETON = <SnapshotCardSkeleton />;

type SnapshotCarouselHeaderProps = {
  heading: React.ReactNode;
  controls?: React.ReactNode;
};

const SnapshotCarouselHeader = ({ heading, controls }: SnapshotCarouselHeaderProps) => (
  <div className="flex items-center justify-between gap-3 pb-3">
    {heading}
    <div className="flex items-center gap-1">{controls}</div>
  </div>
);

type SnapshotCarouselSkeletonItemsProps = {
  skeleton: React.ReactNode;
};

const SnapshotCarouselSkeletonItems = ({ skeleton }: SnapshotCarouselSkeletonItemsProps) =>
  Array.from({ length: PAGE_SKELETON_COUNT }, (_, index) => (
    <CarouselItem key={index} aria-hidden className={ITEM_CLASS_NAME}>
      {skeleton}
    </CarouselItem>
  ));

type SnapshotCarouselProps<T> = {
  heading: string;
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => React.ReactNode;
  skeleton?: React.ReactNode;
  emptyMessage: string;
  hasNextPage?: boolean;
  isFetchingNextPage?: boolean;
  onLoadMore?: () => void;
};

export const SnapshotCarousel = <T,>({
  heading,
  items,
  getKey,
  renderItem,
  skeleton = DEFAULT_SKELETON,
  emptyMessage,
  hasNextPage = false,
  isFetchingNextPage = false,
  onLoadMore,
}: SnapshotCarouselProps<T>) => {
  const headingId = useId();
  const [api, setApi] = useState<CarouselApi>();

  useEffect(() => {
    if (!api || !hasNextPage || isFetchingNextPage) {
      return;
    }

    const loadMoreNearEnd = () => {
      const lastSnap = api.scrollSnapList().length - 1;

      if (api.selectedScrollSnap() >= lastSnap - LOAD_MORE_PAGES_AHEAD) {
        onLoadMore?.();
      }
    };

    loadMoreNearEnd();
    api.on("select", loadMoreNearEnd);
    api.on("reInit", loadMoreNearEnd);

    return () => {
      api.off("select", loadMoreNearEnd);
      api.off("reInit", loadMoreNearEnd);
    };
  }, [api, hasNextPage, isFetchingNextPage, onLoadMore]);

  const headingElement = (
    <Typography variant="h3" as="h2" id={headingId}>
      {heading}
    </Typography>
  );

  if (items.length === 0 && !hasNextPage) {
    return (
      <section aria-labelledby={headingId}>
        <SnapshotCarouselHeader heading={headingElement} />
        <Typography variant="caption" as="p">
          {emptyMessage}
        </Typography>
      </section>
    );
  }

  return (
    <Carousel
      opts={{ align: "start", slidesToScroll: "auto" }}
      setApi={setApi}
      aria-labelledby={headingId}
    >
      <SnapshotCarouselHeader
        heading={headingElement}
        controls={
          <>
            <CarouselPrevious aria-label={`previous ${heading}`} />
            <CarouselNext aria-label={`next ${heading}`} />
          </>
        }
      />
      <CarouselContent>
        {items.map((item) => (
          <CarouselItem key={getKey(item)} className={ITEM_CLASS_NAME}>
            {renderItem(item)}
          </CarouselItem>
        ))}
        {hasNextPage ? <SnapshotCarouselSkeletonItems skeleton={skeleton} /> : null}
      </CarouselContent>
    </Carousel>
  );
};

type SnapshotCarouselSkeletonProps = {
  skeleton?: React.ReactNode;
};

export const SnapshotCarouselSkeleton = ({
  skeleton = DEFAULT_SKELETON,
}: SnapshotCarouselSkeletonProps) => (
  <Carousel aria-hidden>
    <SnapshotCarouselHeader
      heading={<TypographySkeleton variant="h3" className="w-40" />}
      controls={
        <>
          <ButtonSkeleton size="icon-sm" />
          <ButtonSkeleton size="icon-sm" />
        </>
      }
    />
    <CarouselContent>
      <SnapshotCarouselSkeletonItems skeleton={skeleton} />
    </CarouselContent>
  </Carousel>
);
