package lab;

import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.nio.file.Files;
import java.nio.file.Path;
import net.milkbowl.vault.economy.Economy;
import net.milkbowl.vault.economy.EconomyResponse;
import org.bukkit.OfflinePlayer;
import org.bukkit.plugin.ServicePriority;
import org.bukkit.plugin.java.JavaPlugin;

/** Yalnızca yerel Paper testinde, Ali botunun Vault çağrıları için hata üretir. */
public final class VaultFaults extends JavaPlugin {
    private boolean paid;

    @Override
    public void onEnable() {
        if (!Boolean.getBoolean("sansspawner.vaultTest") || !"127.0.0.1".equals(getServer().getIp())) {
            throw new IllegalStateException("Yalıtılmış test sunucusu gerekli");
        }
        getServer().getScheduler().runTask(this, () -> {
            var services = getServer().getServicesManager();
            var base = services.load(Economy.class);
            if (base == null) throw new IllegalStateException("Vault sağlayıcısı bulunamadı");
            Economy simulated = (Economy) Proxy.newProxyInstance(Economy.class.getClassLoader(),
                    new Class<?>[]{Economy.class}, (proxy, method, args) -> invoke(base, method, args));
            services.register(Economy.class, simulated, this, ServicePriority.Highest);
            getLogger().info("Test provider active: " + (services.load(Economy.class) == simulated));
        });
    }

    private Object invoke(Economy base, Method method, Object[] args) throws Throwable {
        try {
            if (args == null || args.length == 0 || !(args[0] instanceof OfflinePlayer p)
                    || !"Ali".equals(p.getName())) {
                return method.invoke(base, args);
            }
            Path path = Path.of("vault-mode.txt");
            String mode = Files.exists(path) ? Files.readString(path).trim() : "";
            String name = method.getName();
            if (name.equals("getBalance") && (mode.equals("read") || (paid && mode.equals("post")))) {
                getLogger().info("simulated balance failure " + mode);
                throw new IllegalStateException("LAB_BALANCE");
            }
            if (name.equals("has") && mode.equals("has")) throw new IllegalStateException("LAB_HAS");
            if (!name.equals("withdrawPlayer")) return method.invoke(base, args);
            getLogger().info("withdraw invoked " + mode);
            if (mode.equals("throw")) throw new IllegalStateException("LAB_WITHDRAW");
            if (mode.equals("null")) return null;
            if (mode.equals("reject")) {
                return new EconomyResponse(0, base.getBalance(p), EconomyResponse.ResponseType.FAILURE,
                        "İşlem reddedildi.\r\nLütfen bekleyin.");
            }
            Object result = method.invoke(base, args);
            paid = true;
            if (mode.equals("lost")) throw new IllegalStateException("LAB_LOST_RESPONSE");
            return result;
        } catch (InvocationTargetException ex) {
            throw ex.getCause();
        }
    }
}
