// https://vike.dev/Layout

import "@mantine/core/styles.css";
import logoUrl from "../assets/logo.svg";
import { useEffect, useState } from "react";
import type { MantineThemeOverride } from "@mantine/core";
import { AppShell, Burger, createTheme, Group, Image, MantineProvider } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { Link } from "../components/Link";
import { getTaskPrefix } from "../components/task-paths";

const theme: MantineThemeOverride = createTheme({
    /** Put your mantine theme override here */
    primaryColor: "violet",
});

export default function Layout({ children }: { children: React.ReactNode }) {
    const [opened, { toggle }] = useDisclosure();
    const [taskPrefix, setTaskPrefix] = useState("");

    useEffect(() => {
        setTaskPrefix(getTaskPrefix(window.location.pathname));
    }, []);

    const homeHref = taskPrefix === "/task-1" ? `${taskPrefix}/` : taskPrefix ? `${taskPrefix}/land` : "/";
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
                        <a href={homeHref} data-vike-reload>
                            {" "}
                            <Image h={50} fit="contain" src={logoUrl} />{" "}
                        </a>
                    </Group>
                </AppShell.Header>
                <AppShell.Navbar p="md">
                    {(!taskPrefix || taskPrefix === "/task-1") && (
                        <Link href={taskPrefix ? `${taskPrefix}/` : "/"} label="All observations" />
                    )}
                    <Link href={`${taskPrefix}/land`} label="Land and air" />
                    <Link href={`${taskPrefix}/sea`} label="Sea" />
                </AppShell.Navbar>
                <AppShell.Main> {children} </AppShell.Main>
            </AppShell>
        </MantineProvider>
    );
}
