// Staging is volatile. Writes may only touch fields exposed by Mapper 08.
#[derive(Default)]
pub(super) struct Stage {
    next: usize,
    count: usize,
}
impl Stage {
    pub(super) fn push(&mut self, target: &mut [u8; 2640], cmd: &[u8; 12]) -> bool {
        if cmd[0] & 0xf0 != 0x80 {return false}
        let index = (u16::from_be_bytes([cmd[0],cmd[1]]) & 0xfff) as usize;
        let p = 2*index;
        if index < self.next || !matches!(p,0..=878|888..=890|896..=946|960..=1470|1480..=2198) {return false}
        target[p..p+2].copy_from_slice(&cmd[2..4]);
        self.next=index+1;
        self.count+=1;
        true
    }
    pub(super) fn complete(&self, cmd:&[u8;12])->bool {
        cmd[0]==12 && self.count!=0 && u16::from_be_bytes([cmd[2],cmd[3]]) as usize==self.count
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_offsets_and_replay(){
        let mut a=[0;2640];
        let mut stage=Stage::default();
        let mut cmd=[0;12];
        assert!(!stage.complete(&cmd));
        for i in 0..4096usize{
            cmd[..2].copy_from_slice(&(0x8000|i as u16).to_be_bytes());
            cmd[2]=1;
            let allowed=matches!(i,0..=439|444..=445|448..=473|480..=735|740..=1099);
            assert_eq!(stage.push(&mut a,&cmd),allowed);
            assert!(!stage.push(&mut a,&cmd));
        }
        cmd[0]=12;
        assert!(!stage.complete(&cmd));
        cmd[2..4].copy_from_slice(&1084u16.to_be_bytes());
        assert!(stage.complete(&cmd));
        assert_eq!(a.iter().filter(|&&v|v==1).count(),1084);
        assert_eq!(&a[880..888], &[0;8]);
    }
}
