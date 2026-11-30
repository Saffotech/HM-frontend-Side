import { Menu } from "lucide-react";
import { usePlatform } from "../../../shared/context/PlatformContext";
import { initials } from "../../../shared/utils/validation";
import { platformPath } from "../../../shared/paths";
import useLogoutConfirmation from "@/shared/hooks/useLogoutConfirmation";
import PortalProfileMenu from "../../../shared/portal/PortalProfileMenu";
import Breadcrumbs from "./Breadcrumbs";
import "../../../shared/layout/Header.css";

export default function Header({ navOpen = false, onOpenNav }) {
  const { sessionFor, signOutPortal } = usePlatform();
  const session = sessionFor("platform");
  const name = session?.name || "Platform Admin";
  const logoutConfirmation = useLogoutConfirmation(() => signOutPortal("platform"));

  return (
    <header className="header">
      <div className="header-left">
        <button type="button" className="icon-btn nav-toggle" aria-label="Open navigation" aria-expanded={navOpen} onClick={onOpenNav}>
          <Menu size={18} aria-hidden="true" />
        </button>
        <Breadcrumbs />
      </div>
      <div className="header-right">
        <PortalProfileMenu
          profilePath={platformPath("/profile")}
          menuLabel={`Account menu for ${name}`}
          onLogout={logoutConfirmation.requestLogout}
          trigger={(
            <>
              <span className="avatar">{initials(name)}</span>
              <span className="user-meta">
                <strong>{name}</strong>
              </span>
            </>
          )}
        />
      </div>
      {logoutConfirmation.dialog}
    </header>
  );
}
