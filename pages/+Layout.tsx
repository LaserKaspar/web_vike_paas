// https://vike.dev/Layout

import "@mantine/core/styles.css";
import logoUrl from "../assets/logo.svg";
import { useEffect, useState } from "react";
import type { MantineThemeOverride } from "@mantine/core";
import { AppShell, Burger, createTheme, Group, Image, MantineProvider } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Link } from "../components/Link";

const theme: MantineThemeOverride = createTheme({
    /** Put your mantine theme override here */
    primaryColor: "violet",
});

export default function Layout({ children }: { children: React.ReactNode }) {
    const [opened, { toggle }] = useDisclosure();
    const [isKubernetes, setIsKubernetes] = useState(false);

    useEffect(() => {
        setIsKubernetes(window.location.pathname.startsWith("/k8s/"));
    }, []);

    const routePrefix = isKubernetes ? "/k8s" : "";
    return (
        <MantineProvider theme={theme}>
            <AppShell
                header={{ height: 60 }}
                navbar={{ width: 300, breakpoint: "sm", collapsed: { mobile: !opened } }}
                padding="md"
            >
                <AppShell.Header>
                    <Group h="100%" px="md">
                        <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
                        <a href={isKubernetes ? "/k8s/land" : "/"}>
                            {" "}
                            <Image h={50} fit="contain" src={logoUrl} />{" "}
                        </a>
                    </Group>
                </AppShell.Header>
                <AppShell.Navbar p="md">
                    {!isKubernetes && <Link href="/" label="All observations" />}
                    <Link href={`${routePrefix}/land`} label="Land and air" />
                    <Link href={`${routePrefix}/sea`} label="Sea" />
                </AppShell.Navbar>
                <AppShell.Main> {children} </AppShell.Main>
            </AppShell>
        </MantineProvider>
    );
}
