package com.jeopardy.api;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.Enumeration;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/network")
public class NetworkController {

    public record NetworkInfo(String lanIp) {}

    @GetMapping
    public NetworkInfo getNetworkInfo() {
        return new NetworkInfo(detectLanIpv4());
    }

    static String detectLanIpv4() {
        String preferred = null;
        String fallback = null;
        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            if (interfaces == null) {
                return null;
            }
            for (NetworkInterface iface : Collections.list(interfaces)) {
                if (!iface.isUp() || iface.isLoopback() || iface.isVirtual()) {
                    continue;
                }
                String name = iface.getName() == null ? "" : iface.getName().toLowerCase();
                boolean ignoredAdapter = name.startsWith("utun")
                        || name.startsWith("awdl")
                        || name.startsWith("llw")
                        || name.startsWith("docker")
                        || name.startsWith("br-")
                        || name.startsWith("veth");
                if (ignoredAdapter) {
                    continue;
                }
                for (InetAddress addr : Collections.list(iface.getInetAddresses())) {
                    if (!(addr instanceof Inet4Address) || addr.isLoopbackAddress() || addr.isLinkLocalAddress()) {
                        continue;
                    }
                    String ip = addr.getHostAddress();
                    if (addr.isSiteLocalAddress() && (name.startsWith("en") || name.startsWith("wl") || name.startsWith("eth"))) {
                        preferred = ip;
                        break;
                    }
                    if (addr.isSiteLocalAddress() && fallback == null) {
                        fallback = ip;
                    } else if (fallback == null) {
                        fallback = ip;
                    }
                }
                if (preferred != null) {
                    break;
                }
            }
        } catch (Exception ignored) {
            return null;
        }
        return preferred != null ? preferred : fallback;
    }
}
