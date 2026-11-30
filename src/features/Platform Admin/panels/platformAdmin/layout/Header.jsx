import { ChevronDown, Menu } from "lucide-react";
import { usePlatform } from "../../../shared/context/PlatformContext";
import { platformPath } from "../../../shared/paths";
import useLogoutConfirmation from "@/shared/hooks/useLogoutConfirmation";
import AvatarImage from "../../../shared/portal/profile/AvatarImage";
import PortalProfileMenu from "../../../shared/portal/PortalProfileMenu";
import Breadcrumbs from "./Breadcrumbs";
import "../../../shared/layout/Header.css";

export default function Header({ navOpen = false, onOpenNav }) {
  const { sessionFor, signOutPortal, portalProfile } = usePlatform();
  const session = sessionFor("platform");
  const name = session?.name || "Platform Admin";
  const photo = portalProfile("platform")?.photoUrl || "";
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
              <span className="avatar" aria-hidden="true"><AvatarImage photo={photo} name={name} /></span>
              <span className="user-meta">
                <strong>{name}</strong>
              </span>
              <ChevronDown size={16} aria-hidden="true" className="portal-user-chevron" />
            </>
          )}
        />
      </div>
      {logoutConfirmation.dialog}
    </header>
  );
}
