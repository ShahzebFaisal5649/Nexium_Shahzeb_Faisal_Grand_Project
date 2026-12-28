"use client";
import dynamic from "next/dynamic";

const holder = (className: string) => {
  const Holder = () => <div className={`${className} w-full`} />;
  return Holder;
};

export const MatchScene = dynamic(() => import("./MatchScene"), { ssr: false, loading: holder("h-[250px] sm:h-[420px]") });
export const ReorderScene = dynamic(() => import("./ReorderScene"), { ssr: false, loading: holder("h-[300px] sm:h-[440px]") });
export const PipelineScene = dynamic(() => import("./PipelineScene"), { ssr: false, loading: holder("h-[320px] sm:h-[360px]") });
