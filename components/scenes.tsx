"use client";
import dynamic from "next/dynamic";

const holder = (className: string) => {
  const Holder = () => <div className={`${className} w-full`} />;
  return Holder;
};

// three.js is only fetched when a page that shows a scene is opened.
export const DeskScene = dynamic(() => import("./DeskScene"), { ssr: false, loading: holder("h-[360px] sm:h-[520px]") });
export const MatchScene = dynamic(() => import("./MatchScene"), { ssr: false, loading: holder("h-[250px] sm:h-[420px]") });
export const ReorderScene = dynamic(() => import("./ReorderScene"), { ssr: false, loading: holder("h-[300px] sm:h-[440px]") });
export const PipelineScene = dynamic(() => import("./PipelineScene"), { ssr: false, loading: holder("h-[300px] sm:h-[340px]") });
