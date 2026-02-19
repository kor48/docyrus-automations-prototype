import { useCallback, useEffect, useMemo, useState } from "react";

export type AppRouteView = "automation" | "mdr_list" | "mdr_detail" | "mdr_public";

export interface AppRoute {
  view: AppRouteView;
  pathname: string;
  params: {
    mdrId?: string;
    slug?: string;
  };
}

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "") {
    return "/";
  }

  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (normalized.length > 1 && normalized.endsWith("/")) {
    return normalized.slice(0, -1);
  }

  return normalized;
}

export function matchRoute(pathname: string): AppRoute {
  const normalizedPath = normalizePathname(pathname);
  const publicMatch = normalizedPath.match(/^\/mdr\/public\/([^/]+)$/);
  if (publicMatch?.[1]) {
    return {
      view: "mdr_public",
      pathname: normalizedPath,
      params: {
        slug: decodeURIComponent(publicMatch[1])
      }
    };
  }

  const detailMatch = normalizedPath.match(/^\/mdr\/([^/]+)$/);
  if (detailMatch?.[1]) {
    return {
      view: "mdr_detail",
      pathname: normalizedPath,
      params: {
        mdrId: decodeURIComponent(detailMatch[1])
      }
    };
  }

  if (normalizedPath === "/mdr") {
    return {
      view: "mdr_list",
      pathname: normalizedPath,
      params: {}
    };
  }

  return {
    view: "automation",
    pathname: normalizedPath,
    params: {}
  };
}

export function useAppRouter() {
  const [pathname, setPathname] = useState(() => normalizePathname(window.location.pathname));

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePathname(window.location.pathname));
    };

    window.addEventListener("popstate", handlePopState);
    return () => {
      window.removeEventListener("popstate", handlePopState);
    };
  }, []);

  const navigate = useCallback((nextPath: string, options?: { replace?: boolean }) => {
    const normalizedPath = normalizePathname(nextPath);
    const currentPath = normalizePathname(window.location.pathname);
    if (normalizedPath === currentPath) {
      setPathname(normalizedPath);
      return;
    }

    if (options?.replace) {
      window.history.replaceState({}, "", normalizedPath);
    } else {
      window.history.pushState({}, "", normalizedPath);
    }
    setPathname(normalizedPath);
  }, []);

  const route = useMemo(() => matchRoute(pathname), [pathname]);

  return {
    route,
    navigate
  };
}
