import type { ComponentChildren } from "preact";
import { useCallback, useRef } from "preact/hooks";

import { useStoreSelector } from "../../../shared/hooks/useStore";
import type { HomeEnvironment } from "../../types";

import styles from "./HomeControl.module.css";

export const HomeControl = ({
  env,
  controlKey,
  children,
  className = "",
  id,
  title,
  dataId,
  dataKey,
  dataAttributes,
  moving = false,
  onActivate,
  style,
  pressed,
  expanded,
  registered = true,
  preserveSelection = false,
  descriptionId,
  selectOnHover = false,
}: {
  env: HomeEnvironment;
  controlKey: string;
  children: ComponentChildren;
  className?: string;
  id?: string;
  title: string;
  dataId?: string;
  dataKey?: string;
  dataAttributes?: Readonly<Record<`data-${string}`, string | number | boolean>>;
  moving?: boolean;
  onActivate?(): void;
  style?: Record<string, string>;
  pressed?: boolean;
  expanded?: boolean;
  registered?: boolean;
  preserveSelection?: boolean;
  descriptionId?: string;
  selectOnHover?: boolean;
}) => {
  const focused = useStoreSelector(env.state, (state) => registered && state.active && state.selected === controlKey);
  const own = useRef<HTMLDivElement | null>(null);
  const register = useCallback(
    (node: HTMLDivElement | null) => {
      if (own.current && env.nodes.get(controlKey) === own.current) {
        env.nodes.delete(controlKey);
      }
      own.current = node;
      if (node && registered) {
        env.nodes.set(controlKey, node);
      }
    },
    [env, controlKey, registered],
  );
  return (
    <div
      {...dataAttributes}
      ref={register}
      id={id}
      class={styles.control + " " + className}
      role="button"
      aria-label={title}
      aria-describedby={descriptionId}
      title={title}
      tabIndex={focused ? 0 : -1}
      data-id={dataId}
      data-key={dataKey}
      data-focused={focused ? "true" : undefined}
      data-moving={moving ? "true" : undefined}
      aria-pressed={pressed}
      aria-expanded={expanded}
      style={style}
      onMouseEnter={() => {
        const state = env.state.getSnapshot();
        if (selectOnHover && state.active && !state.menu && !state.weatherOpen && !env.runtime.settingsUi?.isOpen()) {
          env.select(controlKey);
        }
      }}
      onClick={() => {
        if (!preserveSelection) {
          env.select(controlKey);
        }
        if (onActivate) {
          onActivate();
        } else {
          env.activate(controlKey);
        }
      }}
    >
      {children}
    </div>
  );
};
