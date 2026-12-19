import React from "react";
import { Link } from "react-router-dom";
import { SectionHeader } from "@/components/SectionHeader";

export default function NotFound() {
  return (
    <div className="max-w-[660px] mx-auto px-4 sm:px-8 pt-20 pb-20 text-center">
      <SectionHeader
        eyebrow="404"
        title="Page not found."
        intro="That view does not exist. Head back to your active workout log."
      />
      <Link
        to="/"
        className="mt-8 inline-flex items-center justify-center h-[44px] px-6 rounded-full bg-primary text-on-primary type-button hover:brightness-95 transition"
      >
        Back to Log
      </Link>
    </div>
  );
}
