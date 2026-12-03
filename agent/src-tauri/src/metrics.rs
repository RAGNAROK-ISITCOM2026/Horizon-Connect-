//! This PC's identity and the readings sent in each beat.

use std::time::Instant;

use sysinfo::{Components, System, MINIMUM_CPU_UPDATE_INTERVAL};

use crate::protocol::Readings;

/// The temperature range the box accepts (embaded/agents.py _REPORT_RANGES); anything outside it
/// is a broken sensor and is sent as null.
const TEMP_RANGE: std::ops::RangeInclusive<i32> = -40..=150;

/// Default name offered in the pairing window: this PC's hostname.
pub fn default_pc_name() -> String {
    // Fails open: the name is only a suggestion the user can edit, so a generic one will do.
    hostname::get()
        .map(|name| name.to_string_lossy().trim().to_owned())
        .ok()
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "PC".to_owned())
}

/// Takes the readings for each beat. Keep one for the life of the beat loop: CPU usage is the
/// difference between two refreshes, so the first reading after creating it is not available.
pub struct Sampler {
    system: Option<System>,
    components: Option<Components>,
    last_cpu_refresh: Instant,
}

impl Sampler {
    pub fn new() -> Sampler {
        // Fails open: a reading sysinfo can't set up is sent as null; the box shows "-".
        let mut system = System::new().map_err(|e| eprintln!("metrics: no CPU readings - {e}")).ok();
        if let Some(system) = system.as_mut() {
            system.refresh_cpu_usage();
        }
        let components = Components::new_with_refreshed_list()
            .map_err(|e| eprintln!("metrics: no temperature readings - {e}"))
            .ok();
        Sampler { system, components, last_cpu_refresh: Instant::now() }
    }

    pub fn sample(&mut self) -> Readings {
        Readings {
            cpu: self.cpu_percent(),
            temp: self.max_temperature(),
            idle_s: idle_seconds(),
            // Not measured yet: no rule for "busy" (game running, download...) has been agreed.
            busy: false,
        }
    }

    fn cpu_percent(&mut self) -> Option<u8> {
        let system = self.system.as_mut()?;
        let enough_time = self.last_cpu_refresh.elapsed() >= MINIMUM_CPU_UPDATE_INTERVAL;
        system.refresh_cpu_usage();
        self.last_cpu_refresh = Instant::now();
        // Two refreshes too close together give a meaningless value: send null rather than noise.
        if !enough_time {
            return None;
        }
        let usage = system.global_cpu_usage();
        usage.is_finite().then(|| usage.round().clamp(0.0, 100.0) as u8)
    }

    fn max_temperature(&mut self) -> Option<i32> {
        let components = self.components.as_mut()?;
        components.refresh(false);
        let hottest = components
            .iter()
            .filter_map(|component| component.temperature())
            .filter(|celsius| celsius.is_finite())
            .fold(None, |hottest: Option<f32>, celsius| Some(hottest.map_or(celsius, |h| h.max(celsius))))?;
        let rounded = hottest.round() as i32;
        TEMP_RANGE.contains(&rounded).then_some(rounded)
    }
}

impl Default for Sampler {
    fn default() -> Self {
        Sampler::new()
    }
}

/// Seconds since the last keyboard or mouse input.
#[cfg(windows)]
fn idle_seconds() -> Option<u64> {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};

    let mut info = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    // SAFETY: info is a valid, writable LASTINPUTINFO with cbSize set, as the API requires.
    let ok = unsafe { GetLastInputInfo(&mut info) } != 0;
    if !ok {
        return None;
    }
    // SAFETY: GetTickCount has no preconditions.
    let now = unsafe { GetTickCount() };
    // Both are 32-bit millisecond tick counts that wrap every 49.7 days: wrapping_sub stays right.
    Some(u64::from(now.wrapping_sub(info.dwTime)) / 1000)
}

/// Not measured on Linux (accepted limitation): there is no single API across X11 and the
/// Wayland compositors, so null is sent and the box shows "-".
#[cfg(not(windows))]
fn idle_seconds() -> Option<u64> {
    None
}
